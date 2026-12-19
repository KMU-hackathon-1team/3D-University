// 바닥(위성사진), 길, 나무, 해(그림자), 건물 이름표
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { centroid, contains, type Building, type XZ } from '../buildings/kit'
import { focus } from './Player'

export const BASE = import.meta.env.BASE_URL + 'data/'
export type Meta = { sizeX: number; sizeZ: number }
export type PathData = { id: number; kind: string; points: XZ[] }
export type Green = { id: string; kind: string; polygon: XZ[] }

export function Ground({ meta }: { meta: Meta }) {
  const tex = useLoader(THREE.TextureLoader, BASE + 'satellite.jpg')
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[meta.sizeX / 2 + 200, 1, meta.sizeZ / 2 + 200]} position={[0, -1, 0]} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[meta.sizeX, meta.sizeZ]} />
        <meshStandardMaterial map={tex} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.05} receiveShadow>
        <planeGeometry args={[meta.sizeX + 400, meta.sizeZ + 400]} />
        <meshStandardMaterial color="#6b8f5a" />
      </mesh>
    </RigidBody>
  )
}

const WALK = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway', 'living_street'])
const ROAD_W: Record<string, number> = { trunk: 14, primary: 12, secondary: 10, tertiary: 8, residential: 6, unclassified: 6, service: 4.5 }

function ribbon(paths: PathData[], width: (k: string) => number, y: number) {
  const pos: number[] = []
  for (const p of paths) {
    const w = width(p.kind) / 2
    for (let i = 0; i < p.points.length - 1; i++) {
      const [ax, az] = p.points[i], [bx, bz] = p.points[i + 1]
      const l = Math.hypot(bx - ax, bz - az) || 1
      const nx = (-(bz - az) / l) * w, nz = ((bx - ax) / l) * w
      const A = [ax + nx, y, az + nz], B = [ax - nx, y, az - nz], C = [bx - nx, y, bz - nz], D = [bx + nx, y, bz + nz]
      // 위를 보는 면이 되도록 두 방향 모두 넣지 않고 법선을 직접 위로 지정
      pos.push(...A, ...B, ...C, ...A, ...C, ...D)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return g
}

export function Paths({ paths }: { paths: PathData[] }) {
  const { walk, road } = useMemo(
    () => ({
      walk: ribbon(paths.filter((p) => WALK.has(p.kind)), (k) => (k === 'steps' ? 3 : 2.4), 0.06),
      road: ribbon(paths.filter((p) => ROAD_W[p.kind]), (k) => ROAD_W[k], 0.04),
    }),
    [paths],
  )
  return (
    <>
      <mesh geometry={road} receiveShadow>
        <meshStandardMaterial color="#4a4d52" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh geometry={walk} receiveShadow>
        <meshStandardMaterial color="#d8cdb4" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </>
  )
}

/** 숲(wood)·공원 영역에 나무를 흩뿌림. 건물·찻길 위는 피함 */
export function Trees({ greens, buildings, paths, meta }: { greens: Green[]; buildings: Building[]; paths: PathData[]; meta: Meta }) {
  const matrices = useMemo(() => {
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const roads = paths.filter((p) => ROAD_W[p.kind] || WALK.has(p.kind))
    const nearRoad = (x: number, z: number) =>
      roads.some((p) => {
        const w = (ROAD_W[p.kind] ?? 2.4) / 2 + 1.5
        for (let i = 0; i < p.points.length - 1; i++) {
          const [ax, az] = p.points[i], [bx, bz] = p.points[i + 1]
          const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L))
          if (Math.hypot(x - ax - t * dx, z - az - t * dz) < w) return true
        }
        return false
      })
    const out: THREE.Matrix4[] = []
    const hx = meta.sizeX / 2, hz = meta.sizeZ / 2
    for (const g of greens) {
      if (g.kind === 'pitch') continue
      const step = g.kind === 'wood' || g.kind === 'scrub' ? 9 : 16
      const xs = g.polygon.map((p) => p[0]), zs = g.polygon.map((p) => p[1])
      for (let x = Math.max(-hx, Math.min(...xs)); x < Math.min(hx, Math.max(...xs)); x += step)
        for (let z = Math.max(-hz, Math.min(...zs)); z < Math.min(hz, Math.max(...zs)); z += step) {
          const px = x + (rnd() - 0.5) * step * 0.9, pz = z + (rnd() - 0.5) * step * 0.9
          if (!contains(g.polygon, px, pz)) continue
          if (buildings.some((b) => contains(b.footprint, px, pz))) continue
          if (nearRoad(px, pz)) continue
          const s = 0.7 + rnd() * 0.7
          out.push(new THREE.Matrix4().compose(new THREE.Vector3(px, 0, pz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(s, s * (0.8 + rnd() * 0.5), s)))
          if (out.length > 6000) return out // shortcut: 개수 상한, 성능 문제면 낮추기
        }
    }
    return out
  }, [greens, buildings, paths, meta])

  const crown = useRef<THREE.InstancedMesh>(null)
  const trunk = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    for (const mesh of [crown.current, trunk.current]) {
      if (!mesh) continue
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [matrices])
  return (
    <>
      <instancedMesh ref={crown} args={[undefined, undefined, matrices.length]} castShadow>
        <coneGeometry args={[2.6, 7, 7]} onUpdate={(g) => g.translate(0, 5.5, 0)} />
        <meshStandardMaterial color="#3d5e32" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={trunk} args={[undefined, undefined, matrices.length]}>
        <cylinderGeometry args={[0.25, 0.35, 2.5, 5]} onUpdate={(g) => g.translate(0, 1.25, 0)} />
        <meshStandardMaterial color="#5a4330" roughness={1} />
      </instancedMesh>
    </>
  )
}

/** 해: 그림자 범위를 플레이어(또는 자유 카메라) 주변으로 따라다니게 해서 해상도 유지 */
export function Sun() {
  const light = useRef<THREE.DirectionalLight>(null)
  const offset = new THREE.Vector3(120, 200, 80)
  useFrame(() => {
    const l = light.current
    if (!l) return
    l.position.set(focus.x, 0, focus.z).add(offset)
    l.target.position.set(focus.x, 0, focus.z)
    l.target.updateMatrixWorld()
  })
  return (
    <>
      <hemisphereLight args={['#dbe8f5', '#6b6650', 0.9]} />
      <directionalLight
        ref={light}
        intensity={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-150}
        shadow-camera-right={150}
        shadow-camera-top={150}
        shadow-camera-bottom={-150}
        shadow-camera-far={600}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
      />
    </>
  )
}

export function Labels({ buildings }: { buildings: Building[] }) {
  const named = useMemo(
    () => buildings.filter((b) => b.name).map((b) => {
      const [cx, cz] = centroid(b.footprint)
      return { id: b.id, name: b.name!, pos: new THREE.Vector3(cx, b.height + 6, cz) }
    }),
    [buildings],
  )
  const refs = useRef<(HTMLDivElement | null)[]>([])
  useFrame(() => {
    named.forEach((l, i) => {
      const el = refs.current[i]
      if (el) el.style.display = l.pos.distanceTo(focus) < 180 ? 'block' : 'none'
    })
  })
  return (
    <>
      {named.map((l, i) => (
        <Html key={l.id} position={l.pos} center zIndexRange={[10, 0]}>
          <div ref={(el) => { refs.current[i] = el }} className="label">{l.name}</div>
        </Html>
      ))}
    </>
  )
}
