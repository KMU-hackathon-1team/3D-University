// 건물 전체 렌더링.
// - custom/<type>-<osmId>-<이름>.tsx 파일이 있으면 그 건물은 그 컴포넌트로 그림 (등록 불필요, 파일명으로 자동 연결)
// - 없으면 기본 모양(창문 외벽 + 평지붕 + 난간)으로, 전부 합쳐서 한 번에 그림
// - 충돌체는 모든 건물의 외곽선 돌출을 하나로 합친 것 (custom 파일의 meta.height가 있으면 그 높이)
import { Component, Suspense, useMemo, type FC, type ReactNode } from 'react'
import * as THREE from 'three'
import { RigidBody, TrimeshCollider } from '@react-three/rapier'
import { buildingBase, fitToSurfaces, rampSiteEdges, lowestUnder, onSite, terrain } from '../terrain'
import { useGLTF } from '@react-three/drei'
import { MODELS, OFFSET_Y } from './models'
import { ModelBuilding, siteTriangles } from './ModelBuilding'
import { KMU } from '../sceneMode'
import { Mass, capGeometry, contains, facadeMaterial, mergeSimple, plainMaterial, wallsGeometry, type Building, type XZ } from './kit'

type CustomModule = {
  default: FC<{ b: Building }>
  // height: 충돌 높이, footprint: OSM 외곽선이 틀렸을 때 대신 쓸 외곽선, extra: OSM에 없는 부속 건물(충돌용)
  // collider: 충돌 범위를 직접 정함 (필로티처럼 아래가 뚫린 건물), ownsPaths: 이 파일이 직접 그리는 OSM 길 id (Streets는 건너뜀)
  meta?: { height?: number; footprint?: XZ[]; extra?: { footprint: XZ[]; height: number }[]; collider?: (b: Building) => { bottom: number; height: number }; ownsPaths?: number[] }
}
const modules = import.meta.glob<CustomModule>('./custom/*.tsx', { eager: true })
const custom = new Map<string, CustomModule>()
export const ownedPaths = new Set(Object.values(modules).flatMap((m) => m.meta?.ownsPaths ?? []))
for (const [file, mod] of Object.entries(modules)) {
  const m = file.match(/custom\/(way|relation)-(\d+)/)
  if (m) custom.set(`${m[1]}/${m[2]}`, mod)
}

// 건물 하나가 에러 나도 장면 전체가 꺼지지 않게: 그 건물만 기본 모양으로 대체
class Fallback extends Component<{ b: Building; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.error(`건물 ${this.props.b.name ?? this.props.b.id} 모델 오류, 기본 모양으로 대체`, e) }
  render() { return this.state.failed ? <Mass footprint={this.props.b.footprint} top={this.props.b.height} roof={this.props.b.roofColor} /> : this.props.children }
}

export function Buildings({ buildings }: { buildings: Building[] }) {
  // GLB 모델 건물(부지·도로 포함, 모델 메시 충돌) + 나머지는 절차 모델
  // 모델 부지 위에 통째로 얹힌 OSM 건물은 빼서 모델과 겹쳐 떠 보이지 않게 (FitTerrain 안에서 그려져 부지 범위가 정해진 뒤)
  const rest = useMemo(() => {
    const own = buildings.filter((b) => !MODELS[b.id] && !b.footprint.every(([x, z]) => onSite(x, z)))
    // OSM에서 외곽선이 서로 겹친 건물(후문 쪽 빌라 등)은 작은 쪽을 빼서 벽이 서로 뚫고 나오지 않게
    return own.filter((b) => !own.some((o) => o !== b && area(o.footprint) > area(b.footprint) && b.footprint.some(([x, z]) => contains(o.footprint, x, z))))
  }, [buildings])
  return <><ModelsOnly buildings={buildings} />{!KMU && <Procedural buildings={rest} />}</>
}

/** GLB 모델(건물+부지+도로), 충돌은 모델 메시 그대로 */
function ModelsOnly({ buildings }: { buildings: Building[] }) {
  return buildings.filter((b) => MODELS[b.id]).map((b) => (
    <Fallback key={b.id} b={b}>
      <Suspense fallback={null}><ModelBuilding files={MODELS[b.id]} ground={lowestUnder(b.footprint)} offsetY={OFFSET_Y[b.id]} collide /></Suspense>
    </Fallback>
  ))
}

const area = (fp: XZ[]) => Math.abs(fp.reduce((s, [x, z], i) => s + x * fp[(i + 1) % fp.length][1] - fp[(i + 1) % fp.length][0] * z, 0)) / 2
const url = (f: string) => import.meta.env.BASE_URL + 'models/' + f
let fitted: object | null = null
/**
 * GLB 부지를 모두 받은 뒤 땅을 부지 윗면에 맞추고 나서 장면을 그림 (땅·길·나무가 맞춘 높이를 읽게).
 * useGLTF는 ModelBuilding과 같은 파일 목록으로 불러서 캐시를 같이 씀
 */
export function FitTerrain({ buildings, onFit, onDone, children }: { buildings: Building[]; onFit?: () => void; onDone?: () => void; children: ReactNode }) {
  const withModel = buildings.filter((b) => MODELS[b.id])
  // 건물 목록은 고정이라 훅 개수가 바뀌지 않음
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const loaded = withModel.map((b) => useGLTF(MODELS[b.id].map(url)))
  useMemo(() => {
    if (fitted === terrain()) return // 지형 하나에 한 번만 (StrictMode 두 번 실행에도)
    fitted = terrain()
    const tris = (part: 'site' | 'body' | 'all') => withModel.flatMap((b, k) => siteTriangles(loaded[k].map((g) => g.scene), MODELS[b.id], lowestUnder(b.footprint), OFFSET_Y[b.id], part))
    const all = tris('all')
    // onModel 범위는 인스턴싱 부품까지 다: 모델 지붕·도로(road-se, east-road 등)가 인스턴스라 빼면 우리 길이 그 안을 지나감
    fitToSurfaces(tris('site'), all, all)
    const before = terrain().heights.slice()
    onFit?.()
    rampSiteEdges(all, before)
    onDone?.()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <>{children}</>
}

function Procedural({ buildings }: { buildings: Building[] }) {
  const generic = useMemo(() => buildings.filter((b) => !custom.has(b.id) && !MODELS[b.id]), [buildings])
  // 비탈: 1층 바닥 = 외곽선 아래 가장 높은 땅 (안 묻힘), 낮은 쪽은 기단 벽을 가장 낮은 땅까지 내림 (안 뜸)
  const fpOf = (b: Building) => custom.get(b.id)?.meta?.footprint ?? b.footprint
  // GLB 모델 건물은 모델 자체에 기단이 있어서 가장 낮은 땅이 바닥
  const base = useMemo(() => new Map(buildings.map((b) => [b.id, MODELS[b.id] ? lowestUnder(fpOf(b)) : buildingBase(fpOf(b))])), [buildings])
  const plinth = useMemo(() => {
    // 필로티처럼 충돌 범위를 직접 정한 건물은 아래가 뚫려 있어야 하므로 기단 없음
    const parts = buildings.filter((b) => !custom.get(b.id)?.meta?.collider && !MODELS[b.id]).flatMap((b) => {
      const fp = fpOf(b), y = base.get(b.id)!, drop = y - lowestUnder(fp)
      return drop > 0.05 ? [wallsGeometry(fp, -drop - 0.5, 0).translate(0, y, 0)] : []
    })
    if (!parts.length) return null
    const m = mergeSimple(parts)
    parts.forEach((g) => g.dispose())
    return m
  }, [buildings, base])
  const geo = useMemo(() => {
    const up = (g: THREE.BufferGeometry, b: Building) => g.translate(0, base.get(b.id)!, 0)
    const walls = generic.map((b) => up(wallsGeometry(b.footprint, 0, b.height), b))
    const caps = generic.map((b) => ({ geo: up(capGeometry(b.footprint, b.height), b), color: b.roofColor ?? '#9a968e' }))
    const pars = generic.map((b) => up(wallsGeometry(b.footprint, b.height, b.height + 1), b))
    const out = { walls: mergeSimple(walls), caps, pars: mergeSimple(pars) }
    ;[...walls, ...pars].forEach((g) => g.dispose())
    return out
  }, [generic, base])

  const collider = useMemo(() => {
    const parts = buildings.flatMap((b) => {
      const meta = custom.get(b.id)?.meta
      const own = meta?.collider?.(b)
      const drop = own || MODELS[b.id] ? 0 : base.get(b.id)! - lowestUnder(meta?.footprint ?? b.footprint) + 0.5
      const solids = [{ footprint: meta?.footprint ?? b.footprint, bottom: own?.bottom ?? 0, height: own?.height ?? meta?.height ?? b.height }, ...(meta?.extra ?? []).map((e) => ({ ...e, bottom: 0 }))]
      const y = base.get(b.id)!
      return solids.flatMap((s) => [
        wallsGeometry(s.footprint, s.bottom > 0 ? s.bottom : -drop, s.height).translate(0, y, 0),
        capGeometry(s.footprint, s.height).translate(0, y, 0),
        ...(s.bottom > 0 ? [capGeometry(s.footprint, s.bottom).translate(0, y, 0)] : []),
      ])
    })
    const m = mergeSimple(parts)
    parts.forEach((g) => g.dispose())
    const v = m.getAttribute('position').array as Float32Array
    const idx = new Uint32Array(v.length / 3).map((_, i) => i)
    return { v, idx }
  }, [buildings, base])

  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={[collider.v, collider.idx]} />
      </RigidBody>
      {generic.length > 0 && (
        <group>
          <mesh geometry={geo.walls} material={facadeMaterial()} castShadow receiveShadow />
          {geo.caps.map((c, i) => <mesh key={i} geometry={c.geo} material={plainMaterial(c.color)} receiveShadow />)}
          <mesh geometry={geo.pars} material={plainMaterial('#e6e1d6', { side: THREE.DoubleSide })} castShadow />
        </group>
      )}
      {plinth && <mesh geometry={plinth} material={facadeMaterial({ wall: '#c7c1b4', glass: '#4b5f72', frame: '#b5afa2', ratio: 0.45 })} castShadow receiveShadow />}
      {buildings.map((b) => {
        const C = MODELS[b.id] ? undefined : custom.get(b.id)?.default
        return C ? <group key={b.id} position-y={base.get(b.id)}><Fallback b={b}><C b={b} /></Fallback></group> : null
      })}
    </>
  )
}
