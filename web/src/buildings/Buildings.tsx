// 건물 전체 렌더링.
// - custom/<type>-<osmId>-<이름>.tsx 파일이 있으면 그 건물은 그 컴포넌트로 그림 (등록 불필요, 파일명으로 자동 연결)
// - 없으면 기본 모양(창문 외벽 + 평지붕 + 난간)으로, 전부 합쳐서 한 번에 그림
// - 충돌체는 모든 건물의 외곽선 돌출을 하나로 합친 것 (custom 파일의 meta.height가 있으면 그 높이)
import { Component, useMemo, type FC, type ReactNode } from 'react'
import * as THREE from 'three'
import { RigidBody, TrimeshCollider } from '@react-three/rapier'
import { Mass, capGeometry, facadeMaterial, mergeSimple, plainMaterial, wallsGeometry, type Building, type XZ } from './kit'

type CustomModule = {
  default: FC<{ b: Building }>
  // height: 충돌 높이, footprint: OSM 외곽선이 틀렸을 때 대신 쓸 외곽선, extra: OSM에 없는 부속 건물(충돌용)
  meta?: { height?: number; footprint?: XZ[]; extra?: { footprint: XZ[]; height: number }[] }
}
const modules = import.meta.glob<CustomModule>('./custom/*.tsx', { eager: true })
const custom = new Map<string, CustomModule>()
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
  const generic = useMemo(() => buildings.filter((b) => !custom.has(b.id)), [buildings])
  const geo = useMemo(() => {
    const walls = generic.map((b) => wallsGeometry(b.footprint, 0, b.height))
    const caps = generic.map((b) => ({ geo: capGeometry(b.footprint, b.height), color: b.roofColor ?? '#9a968e' }))
    const pars = generic.map((b) => wallsGeometry(b.footprint, b.height, b.height + 1))
    const out = { walls: mergeSimple(walls), caps, pars: mergeSimple(pars) }
    ;[...walls, ...pars].forEach((g) => g.dispose())
    return out
  }, [generic])

  const collider = useMemo(() => {
    const parts = buildings.flatMap((b) => {
      const meta = custom.get(b.id)?.meta
      const solids = [{ footprint: meta?.footprint ?? b.footprint, height: meta?.height ?? b.height }, ...(meta?.extra ?? [])]
      return solids.flatMap((s) => [wallsGeometry(s.footprint, 0, s.height), capGeometry(s.footprint, s.height)])
    })
    const m = mergeSimple(parts)
    parts.forEach((g) => g.dispose())
    const v = m.getAttribute('position').array as Float32Array
    const idx = new Uint32Array(v.length / 3).map((_, i) => i)
    return { v, idx }
  }, [buildings])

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
      {buildings.map((b) => {
        const C = custom.get(b.id)?.default
        return C ? <Fallback key={b.id} b={b}><C b={b} /></Fallback> : null
      })}
    </>
  )
}
