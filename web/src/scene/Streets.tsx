// 길과 길가 시설물: 찻길(아스팔트+중앙선), 보행로, 계단(줄무늬), 횡단보도, 버스정류장, 분수, 기념비, 차단기, 가로등, 벤치
// 데이터: paths.json(OSM highway), details.json(OSM 시설물). 가로등·벤치는 OSM에 없어서 보행로를 따라 일정 간격으로 배치
import { useLayoutEffect, useMemo, useRef } from 'react'
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { contains, plainMaterial, type Building, type XZ } from '../buildings/kit'
import type { PathData } from './World'

export type Details = {
  points: { id: number; kind: string; name: string | null; at: XZ }[]
  lines: { id: number; kind: string; name: string | null; points: XZ[] }[]
}

const ROAD_W: Record<string, number> = {
  trunk: 14, primary: 12, secondary: 10, tertiary: 8, residential: 6, unclassified: 6, service: 4.5,
  trunk_link: 7, primary_link: 6, secondary_link: 6, tertiary_link: 5,
}
const WALK_W: Record<string, number> = { footway: 2.6, path: 2, pedestrian: 5, corridor: 2.6, cycleway: 2.5, living_street: 4 }
const STEPS_W = 3

// ---------- 지오메트리 도우미 ----------

/** 폴리라인을 폭 w의 평평한 띠로. 이음새는 원판으로 메워서 꺾인 곳에 틈이 없게 */
function strip(lines: { points: XZ[]; w: number }[], y: number, joints = true) {
  const pos: number[] = []
  const quad = (A: number[], B: number[], C: number[], D: number[]) => pos.push(...A, ...B, ...C, ...A, ...C, ...D)
  for (const { points, w } of lines) {
    const h = w / 2
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az] = points[i], [bx, bz] = points[i + 1]
      const l = Math.hypot(bx - ax, bz - az) || 1
      const nx = (-(bz - az) / l) * h, nz = ((bx - ax) / l) * h
      quad([ax - nx, y, az - nz], [ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz])
    }
    if (joints) for (const [x, z] of points.slice(1, -1)) {
      const n = 10
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2
        pos.push(x, y, z, x + Math.cos(a1) * h, y, z + Math.sin(a1) * h, x + Math.cos(a0) * h, y, z + Math.sin(a0) * h)
      }
    }
  }
  return upGeometry(pos)
}
/** 위를 보는 면으로 고정 (감기 방향과 무관하게 양면 재질 없이도 보이게 법선만 위로) */
function upGeometry(pos: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const n = new Float32Array(pos.length)
  for (let i = 1; i < n.length; i += 3) n[i] = 1
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3))
  return g
}
/** 폴리라인을 일정 간격으로 걸으며 (위치, 진행방향) 콜백 */
function walk(points: XZ[], every: number, offset: number, fn: (x: number, z: number, dx: number, dz: number) => void) {
  let carry = offset
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1]
    const l = Math.hypot(bx - ax, bz - az)
    if (l < 1e-6) continue
    const dx = (bx - ax) / l, dz = (bz - az) / l
    for (let t = carry; t < l; t += every) fn(ax + dx * t, az + dz * t, dx, dz)
    carry = (carry - l) % every
    if (carry < 0) carry += every
  }
}
/** 점에서 가장 가까운 찻길 구간 (방향·폭·점이 어느 쪽에 있는지) */
function nearestRoad(roads: PathData[], x: number, z: number) {
  let best = { d: Infinity, dx: 1, dz: 0, w: 6, side: 1, px: x, pz: z }
  for (const r of roads) {
    const w = ROAD_W[r.kind]
    for (let i = 0; i < r.points.length - 1; i++) {
      const [ax, az] = r.points[i], [bx, bz] = r.points[i + 1]
      const vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L))
      const px = ax + vx * t, pz = az + vz * t
      const d = Math.hypot(x - px, z - pz)
      if (d < best.d) {
        const l = Math.sqrt(L)
        const cross = vx * (z - az) - vz * (x - ax)
        best = { d, dx: vx / l, dz: vz / l, w, side: cross >= 0 ? 1 : -1, px, pz }
      }
    }
  }
  return best
}

// ---------- 길 ----------

export function Streets({ paths, details, buildings }: { paths: PathData[]; details: Details; buildings: Building[] }) {
  const roads = useMemo(() => paths.filter((p) => ROAD_W[p.kind]), [paths])
  const walks = useMemo(() => paths.filter((p) => WALK_W[p.kind]), [paths])
  const steps = useMemo(() => paths.filter((p) => p.kind === 'steps'), [paths])

  const geo = useMemo(() => {
    const asphalt = strip(roads.map((r) => ({ points: r.points, w: ROAD_W[r.kind] })), 0.04)
    const paving = strip(walks.map((r) => ({ points: r.points, w: WALK_W[r.kind] })), 0.06)
    // 중앙선: 2차로 이상 찻길에 3m 칠하고 3m 띄움
    const center: number[] = []
    for (const r of roads.filter((r) => ROAD_W[r.kind] >= 8)) {
      walk(r.points, 6, 0, (x, z, dx, dz) => {
        const nx = -dz * 0.1, nz = dx * 0.1
        const ex = x + dx * 3, ez = z + dz * 3
        center.push(x - nx, 0.08, z - nz, x + nx, 0.08, z + nz, ex + nx, 0.08, ez + nz, x - nx, 0.08, z - nz, ex + nx, 0.08, ez + nz, ex - nx, 0.08, ez - nz)
      })
    }
    // 계단: 0.35m 간격 줄무늬(단 모서리)
    const stepBase = strip(steps.map((r) => ({ points: r.points, w: STEPS_W })), 0.07)
    const treads: number[] = []
    for (const r of steps) walk(r.points, 0.7, 0.35, (x, z, dx, dz) => {
      const nx = -dz * STEPS_W / 2, nz = dx * STEPS_W / 2
      const ex = x + dx * 0.12, ez = z + dz * 0.12
      treads.push(x - nx, 0.09, z - nz, x + nx, 0.09, z + nz, ex + nx, 0.09, ez + nz, x - nx, 0.09, z - nz, ex + nx, 0.09, ez + nz, ex - nx, 0.09, ez - nz)
    })
    // 횡단보도: 가장 가까운 찻길을 가로지르는 흰 줄
    const zebra: number[] = []
    for (const p of details.points.filter((p) => p.kind === 'crossing')) {
      const r = nearestRoad(roads, p.at[0], p.at[1])
      if (r.d > 10) continue
      const nx = -r.dz, nz = r.dx // 길을 가로지르는 방향
      for (let s = -r.w / 2 + 0.5; s < r.w / 2 - 0.3; s += 1) {
        const cx = r.px + nx * s, cz = r.pz + nz * s
        const hx = r.dx * 1.5, hz = r.dz * 1.5 // 줄 길이 3m (길 방향)
        const wx = nx * 0.25, wz = nz * 0.25 // 줄 폭 0.5m
        zebra.push(cx - hx - wx, 0.09, cz - hz - wz, cx - hx + wx, 0.09, cz - hz + wz, cx + hx + wx, 0.09, cz + hz + wz, cx - hx - wx, 0.09, cz - hz - wz, cx + hx + wx, 0.09, cz + hz + wz, cx + hx - wx, 0.09, cz + hz - wz)
      }
    }
    return { asphalt, paving, center: upGeometry(center), stepBase, treads: upGeometry(treads), zebra: upGeometry(zebra) }
  }, [roads, walks, steps, details])

  const side = THREE.DoubleSide
  return (
    <>
      <mesh geometry={geo.asphalt} material={plainMaterial('#3d4044', { side, roughness: 0.95 })} receiveShadow />
      <mesh geometry={geo.center} material={plainMaterial('#e8c547', { side })} />
      <mesh geometry={geo.paving} material={plainMaterial('#c8c0ae', { side })} receiveShadow />
      <mesh geometry={geo.stepBase} material={plainMaterial('#b3ada1', { side })} receiveShadow />
      <mesh geometry={geo.treads} material={plainMaterial('#7d786f', { side })} />
      <mesh geometry={geo.zebra} material={plainMaterial('#f2f2ee', { side })} />
      <StreetFurniture roads={roads} walks={walks} details={details} buildings={buildings} />
    </>
  )
}

// ---------- 시설물 ----------

function Instanced({ geometry, material, matrices, castShadow = true }: { geometry: THREE.BufferGeometry; material: THREE.Material; matrices: THREE.Matrix4[]; castShadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    matrices.forEach((mx, i) => m.setMatrixAt(i, mx))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [matrices])
  return <instancedMesh ref={ref} args={[geometry, material, matrices.length]} castShadow={castShadow} />
}

const mat = (x: number, y: number, z: number, rotY: number, s = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), new THREE.Vector3(s, s, s))

function StreetFurniture({ roads, walks, details, buildings }: { roads: PathData[]; walks: PathData[]; details: Details; buildings: Building[] }) {
  const { lamps, benches } = useMemo(() => {
    const inBuilding = (x: number, z: number) => buildings.some((b) => contains(b.footprint, x, z))
    const lamps: THREE.Matrix4[] = [], benches: THREE.Matrix4[] = []
    // 가로등: 보행로·교내 찻길 한쪽에 22m 간격 (고속도로·간선도로 제외)
    const lampLines = [...walks.map((p) => ({ p, w: WALK_W[p.kind] })), ...roads.filter((r) => ['service', 'residential', 'unclassified', 'tertiary'].includes(r.kind)).map((p) => ({ p, w: ROAD_W[p.kind] }))]
    for (const { p, w } of lampLines) walk(p.points, 22, 6, (x, z, dx, dz) => {
      const ox = x - dz * (w / 2 + 0.6), oz = z + dx * (w / 2 + 0.6)
      if (!inBuilding(ox, oz) && lamps.length < 700) lamps.push(mat(ox, 0, oz, Math.atan2(dz, -dx))) // 등이 길 쪽을 향하게
    })
    // 벤치: 보행로 반대편에 37m 간격
    for (const p of walks) walk(p.points, 37, 15, (x, z, dx, dz) => {
      const w = WALK_W[p.kind]
      const ox = x + dz * (w / 2 + 0.7), oz = z - dx * (w / 2 + 0.7)
      if (!inBuilding(ox, oz) && benches.length < 250) benches.push(mat(ox, 0, oz, Math.atan2(-dz, dx))) // 앉으면 길을 보게
    })
    return { lamps, benches }
  }, [roads, walks, buildings])

  const g = useMemo(() => ({
    pole: new THREE.CylinderGeometry(0.07, 0.1, 5, 6).translate(0, 2.5, 0),
    head: new THREE.BoxGeometry(0.35, 0.18, 0.9).translate(0, 5, 0.35),
    seat: new THREE.BoxGeometry(1.8, 0.08, 0.5).translate(0, 0.45, 0),
    back: new THREE.BoxGeometry(1.8, 0.45, 0.06).translate(0, 0.75, -0.24),
    legs: new THREE.BoxGeometry(1.6, 0.42, 0.4).translate(0, 0.21, 0),
  }), [])
  const glow = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 0.6 }), [])

  const busStops = details.points.filter((p) => p.kind === 'bus_stop')
  const fountains = details.points.filter((p) => p.kind === 'fountain')
  const monuments = details.points.filter((p) => p.kind === 'monument')
  const gates = details.points.filter((p) => p.kind === 'barrier:lift_gate')

  return (
    <>
      <Instanced geometry={g.pole} material={plainMaterial('#4b5056', { metalness: 0.4, roughness: 0.5 })} matrices={lamps} />
      <Instanced geometry={g.head} material={glow} matrices={lamps} castShadow={false} />
      <Instanced geometry={g.seat} material={plainMaterial('#9b6b43')} matrices={benches} />
      <Instanced geometry={g.back} material={plainMaterial('#9b6b43')} matrices={benches} />
      <Instanced geometry={g.legs} material={plainMaterial('#55595e')} matrices={benches} />

      {busStops.map((p) => {
        const r = nearestRoad(roads, p.at[0], p.at[1])
        // 정류장 점이 차도 위에 찍혀 있으면 길 가장자리 바깥으로 밀어냄
        const off = r.w / 2 + 1.8
        const x = r.px + -r.dz * off * r.side, z = r.pz + r.dx * off * r.side
        return <BusShelter key={p.id} x={x} z={z} rotY={Math.atan2(r.dz * r.side, -r.dx * r.side)} />
      })}
      {fountains.map((p) => <Fountain key={p.id} x={p.at[0]} z={p.at[1]} />)}
      {monuments.map((p) => <Monument key={p.id} x={p.at[0]} z={p.at[1]} />)}
      {gates.map((p) => {
        const r = nearestRoad(roads, p.at[0], p.at[1])
        return <LiftGate key={p.id} x={p.at[0] - r.dz * (r.w / 2)} z={p.at[1] + r.dx * (r.w / 2)} rotY={Math.atan2(-r.dz, r.dx)} length={r.w} />
      })}
    </>
  )
}

/** 버스 정류장: 지붕, 뒷면 유리, 기둥, 벤치. 로컬 +z가 찻길 쪽 */
function BusShelter({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={rotY}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.2, 1.3, 0.1]} position={[0, 1.3, -0.8]} />
      </RigidBody>
      <mesh position={[0, 2.6, 0]} material={plainMaterial('#2f6f8f', { metalness: 0.3, roughness: 0.5 })} castShadow><boxGeometry args={[4.6, 0.12, 2]} /></mesh>
      <mesh position={[0, 1.35, -0.85]} material={plainMaterial('#a9c4d2', { roughness: 0.1, metalness: 0.2 })}><boxGeometry args={[4.4, 2.3, 0.05]} /></mesh>
      {[-2.2, 2.2].map((px) => (
        <mesh key={px} position={[px, 1.3, -0.85]} material={plainMaterial('#3a3f44', { metalness: 0.5 })}><boxGeometry args={[0.1, 2.6, 0.1]} /></mesh>
      ))}
      <mesh position={[0, 0.45, -0.55]} material={plainMaterial('#8a8f94', { metalness: 0.4 })} castShadow><boxGeometry args={[3, 0.08, 0.45]} /></mesh>
      <mesh position={[1.9, 1.2, -0.3]} material={plainMaterial('#f3f3f0')}><boxGeometry args={[0.6, 1, 0.08]} /></mesh>
    </group>
  )
}

function Fountain({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <RigidBody type="fixed" colliders={false}><CylinderCollider args={[0.3, 3.2]} position={[0, 0.3, 0]} /></RigidBody>
      <mesh position={[0, 0.3, 0]} material={plainMaterial('#c9c3b6')} castShadow receiveShadow><cylinderGeometry args={[3.2, 3.4, 0.6, 24]} /></mesh>
      <mesh position={[0, 0.55, 0]} material={plainMaterial('#4f8fb0', { roughness: 0.05, metalness: 0.2 })}><cylinderGeometry args={[2.9, 2.9, 0.05, 24]} /></mesh>
      <mesh position={[0, 1, 0]} material={plainMaterial('#b8b1a3')} castShadow><cylinderGeometry args={[0.35, 0.5, 1.4, 10]} /></mesh>
      <mesh position={[0, 1.9, 0]} material={plainMaterial('#cfe6f2', { roughness: 0.05 })}><coneGeometry args={[0.6, 1, 10, 1, true]} /></mesh>
    </group>
  )
}

function Monument({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <RigidBody type="fixed" colliders={false}><CuboidCollider args={[1.5, 0.5, 1.5]} position={[0, 0.5, 0]} /></RigidBody>
      <mesh position={[0, 0.4, 0]} material={plainMaterial('#9c968b')} castShadow receiveShadow><boxGeometry args={[3, 0.8, 3]} /></mesh>
      <mesh position={[0, 2.4, 0]} material={plainMaterial('#d8d2c4')} castShadow><boxGeometry args={[0.9, 3.2, 0.5]} /></mesh>
    </group>
  )
}

/** 차단기: 기둥 + 빨강·흰 줄무늬 막대(길을 가로지름) */
function LiftGate({ x, z, rotY, length }: { x: number; z: number; rotY: number; length: number }) {
  const n = Math.max(2, Math.round(length / 0.8))
  return (
    <group position={[x, 0, z]} rotation-y={rotY}>
      <mesh position={[0, 0.5, 0]} material={plainMaterial('#e3c43c')} castShadow><boxGeometry args={[0.5, 1, 0.5]} /></mesh>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[0, 1, -(i + 0.5) * (length / n)]} material={plainMaterial(i % 2 ? '#f4f4f0' : '#d23a2f')}>
          <boxGeometry args={[0.08, 0.08, length / n]} />
        </mesh>
      ))}
    </group>
  )
}
