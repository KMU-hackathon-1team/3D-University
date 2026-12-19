// 길과 길가 시설물: 찻길(아스팔트+중앙선), 보행로, 계단(줄무늬), 횡단보도, 버스정류장, 분수, 기념비, 차단기, 가로등, 벤치
// 데이터: paths.json(OSM highway), details.json(OSM 시설물). 가로등·벤치는 OSM에 없어서 보행로를 따라 일정 간격으로 배치
import { useLayoutEffect, useMemo, useRef } from 'react'
import { CuboidCollider, CylinderCollider, RigidBody, TrimeshCollider } from '@react-three/rapier'
import * as THREE from 'three'
import { HOOPS, LIP_RAMPS, PLAZAS, REST_ID } from './manual'
import { useGLTF } from '@react-three/drei'
import { capGeometry, contains, mergeSimple, plainMaterial, type Building, type XZ } from '../buildings/kit'
import { densify, drape, heightAt, onModel, sinkUnder } from '../terrain'
import { ownedPaths } from '../buildings/Buildings'
import type { PathData } from './World'

export type Details = {
  points: { id: number; kind: string; name: string | null; at: XZ }[]
  lines: { id: number; kind: string; name: string | null; points: XZ[] }[]
}

export const ROAD_W: Record<string, number> = {
  trunk: 14, primary: 12, secondary: 10, tertiary: 8, residential: 6, unclassified: 6, service: 4.5,
  trunk_link: 7, primary_link: 6, secondary_link: 6, tertiary_link: 5,
}
export const WALK_W: Record<string, number> = { footway: 2.6, path: 2, pedestrian: 5, corridor: 2.6, cycleway: 2.5, living_street: 4 }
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
      // 폭도 2m(지형 격자) 이하 조각으로: 가장자리만 땅에 맞추면 가운데서 땅이 길을 뚫고 솟음
      const n = Math.ceil(w / 2)
      for (let s = 0; s < n; s++) {
        const f0 = (2 * s) / n - 1, f1 = (2 * (s + 1)) / n - 1
        quad([ax + nx * f0, y, az + nz * f0], [ax + nx * f1, y, az + nz * f1], [bx + nx * f1, y, bz + nz * f1], [bx + nx * f0, y, bz + nz * f0])
      }
    }
    if (joints) for (let i = 1; i < points.length - 1; i++) {
      const [px, pz] = points[i - 1], [x, z] = points[i], [qx, qz] = points[i + 1]
      const ux = x - px, uz = z - pz, vx = qx - x, vz = qz - z
      if (Math.abs(ux * vz - uz * vx) < 0.03 * Math.hypot(ux, uz) * Math.hypot(vx, vz) && ux * vx + uz * vz > 0) continue // 곧게 이어지는 곳은 띠끼리 딱 맞음
      const n = 10, m = Math.ceil(h / 2) // 원도 2m 고리로 나눠 땅에 맞춤
      const at = (a: number, r: number) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r]
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2
        pos.push(x, y, z, ...at(a1, h / m), ...at(a0, h / m))
        for (let r = 1; r < m; r++) quad(at(a0, (h * r) / m), at(a1, (h * r) / m), at(a1, (h * (r + 1)) / m), at(a0, (h * (r + 1)) / m))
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

/** 폴리라인에서 keep이 거짓인 점을 잘라 여러 토막으로. 경계에서 한 점씩 더 넣어 모델 가장자리와 틈 없이 겹치게 */
export function clipLine(points: XZ[], keep: (x: number, z: number, nx: number, nz: number) => boolean) {
  // nx, nz: 그 점에서 길에 수직인 단위 방향
  const ok = points.map(([x, z], i) => {
    const [ax, az] = points[Math.max(0, i - 1)], [bx, bz] = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1
    return keep(x, z, -(bz - az) / l, (bx - ax) / l)
  })
  const out: XZ[][] = []
  for (let k = 0; k < points.length - 1; k++) {
    if (!ok[k] && !ok[k + 1]) continue // 구간 양 끝이 다 모델 위면 버림
    const last = out[out.length - 1]
    if (last && last[last.length - 1] === points[k]) last.push(points[k + 1])
    else out.push([points[k], points[k + 1]])
  }
  return out
}
console.assert(clipLine([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], (x) => x !== 2 && x !== 3).length === 2, 'clipLine')

// ---------- 길 ----------

/** 그릴 찻길·보행로 (부지에 맞춘 뒤에만 부를 것: onModel을 씀) */
function streetLines(paths: PathData[]) {
  // 2m(지형 격자) 간격으로 점을 촘촘히 해서 지형을 따라 휘게
  // GLB 부지(마당·모델 도로) 위와 모델 건물 안은 모델이 길을 갖고 있으니 우리 길은 안 그림 (묻히거나 겹치지 않게)
  const dense = paths.filter((p) => !ownedPaths.has(p.id)).flatMap((p) => {
    const half = ((ROAD_W[p.kind] ?? WALK_W[p.kind] ?? 0) / 2) * 0.7 // 가운데선 말고 길 폭 안쪽까지 봐서 나란히 놓인 모델 도로와도 안 겹치게
    return clipLine(densify(p.points, 2), (x, z, nx, nz) => !onModel(x, z) && !onModel(x + nx * half, z + nz * half) && !onModel(x - nx * half, z - nz * half)).map((points) => ({ ...p, points }))
  })
  return { roads: dense.filter((p) => ROAD_W[p.kind]), walks: dense.filter((p) => WALK_W[p.kind]) }
}
const ROAD_Y = 0.04, WALK_Y = 0.06
const roadStrip = (roads: PathData[]) => strip(roads.map((r) => ({ points: r.points, w: ROAD_W[r.kind] })), ROAD_Y)
const walkStrip = (walks: PathData[]) => strip(walks.map((r) => ({ points: r.points, w: WALK_W[r.kind] })), WALK_Y)
/** 길 띠 아래로 땅을 내림 (땅이 길을 뚫고 솟지 않게). 지형을 다 맞춘 뒤, 땅 메시를 만들기 전에 */
export function sinkUnderStreets(paths: PathData[]) {
  const { roads, walks } = streetLines(paths)
  sinkUnder(roadStrip(roads).getAttribute('position').array)
  sinkUnder(walkStrip(walks).getAttribute('position').array)
}

export function Streets({ paths, details, buildings }: { paths: PathData[]; details: Details; buildings: Building[] }) {
  const { roads, walks } = useMemo(() => streetLines(paths), [paths])
  const steps = useMemo(() => paths.filter((p) => p.kind === 'steps' && !ownedPaths.has(p.id) && p.points.every(([x, z]) => !onModel(x, z))), [paths])

  const geo = useMemo(() => {
    const asphalt = roadStrip(roads)
    const paving = walkStrip(walks)
    // 중앙선: 2차로 이상 찻길에 3m 칠하고 3m 띄움
    const center: number[] = []
    for (const r of roads.filter((r) => ROAD_W[r.kind] >= 8)) {
      walk(r.points, 6, 0, (x, z, dx, dz) => {
        const nx = -dz * 0.1, nz = dx * 0.1
        const ex = x + dx * 3, ez = z + dz * 3
        center.push(x - nx, 0.08, z - nz, x + nx, 0.08, z + nz, ex + nx, 0.08, ez + nz, x - nx, 0.08, z - nz, ex + nx, 0.08, ez + nz, ex - nx, 0.08, ez - nz)
      })
    }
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
    const plazas = mergeSimple(PLAZAS.map((p) => capGeometry(p.polygon, 0.07).toNonIndexed()))
    return { plazas: drape(plazas), asphalt: drape(asphalt), paving: drape(paving), center: drape(upGeometry(center)), zebra: drape(upGeometry(zebra)) }
  }, [roads, walks, details])

  const side = THREE.DoubleSide
  return (
    <>
      <mesh geometry={geo.asphalt} material={plainMaterial('#3d4044', { side, roughness: 0.95 })} receiveShadow />
      <mesh geometry={geo.center} material={plainMaterial('#e8c547', { side })} />
      <mesh geometry={geo.paving} material={plainMaterial('#c8c0ae', { side })} receiveShadow />
      <Stairs steps={steps} />
      <mesh geometry={geo.plazas} material={plainMaterial('#cbc4b4', { side })} receiveShadow />
      <mesh geometry={geo.zebra} material={plainMaterial('#f2f2ee', { side })} />
      <StreetFurniture roads={roads} walks={walks} details={details} buildings={buildings} />
      {LIP_RAMPS.map((r) => <LipRamp key={r.name} ramp={r} />)}
    </>
  )
}

// ---------- 포장 단 경사로 ----------

/** 쐐기 삼각형들 (9개 값씩): open 변마다 판 가장자리에서 바깥으로 run m, drop m 아래로. 이어지는 두 변 사이 꺾인 곳은 삼각형 */
export function lipRampTriangles({ top, drop, run, polygon, open }: { top: number; drop: number; run: number; polygon: XZ[]; open: number[] }) {
  const out: number[] = [], n = polygon.length, y1 = top - drop
  let area = 0
  for (let k = 0; k < n; k++) { const [ax, az] = polygon[k], [bx, bz] = polygon[(k + 1) % n]; area += ax * bz - bx * az }
  const outer = new Map<number, [XZ, XZ]>()
  for (const k of open) {
    const [ax, az] = polygon[k], [bx, bz] = polygon[(k + 1) % n], l = Math.hypot(bx - ax, bz - az) || 1
    const s = area > 0 ? 1 : -1 // 감기 방향에 따라 바깥쪽
    const nx = (s * (bz - az)) / l, nz = (-s * (bx - ax)) / l
    const A2: XZ = [ax + nx * run, az + nz * run], B2: XZ = [bx + nx * run, bz + nz * run]
    outer.set(k, [A2, B2])
    out.push(ax, top, az, A2[0], y1, A2[1], bx, top, bz, bx, top, bz, A2[0], y1, A2[1], B2[0], y1, B2[1])
  }
  for (const k of open) {
    const next = outer.get((k + 1) % n)
    if (!next) continue
    const [px, pz] = polygon[(k + 1) % n], a = outer.get(k)![1], b = next[0]
    out.push(px, top, pz, a[0], y1, a[1], b[0], y1, b[1])
  }
  // 모든 면이 위를 보게 감기 방향 맞춤 (재질이 앞면만 그려도 보이게)
  for (let k = 0; k < out.length; k += 9) {
    const ux = out[k + 3] - out[k], uz = out[k + 5] - out[k + 2], vx = out[k + 6] - out[k], vz = out[k + 8] - out[k + 2]
    if (uz * vx - ux * vz < 0) for (let c = 0; c < 3; c++) [out[k + 3 + c], out[k + 6 + c]] = [out[k + 6 + c], out[k + 3 + c]]
  }
  return out
}
{ // 사각형 두 변: 쐐기 2개(삼각형 4) + 꺾인 곳 1, 바깥쪽으로 내려감
  const t = lipRampTriangles({ top: 1, drop: 0.5, run: 2, polygon: [[0, 0], [10, 0], [10, 10], [0, 10]], open: [0, 1] })
  console.assert(t.length === 9 * 5 && t.every((v, i) => i % 3 !== 1 || v === 1 || v === 0.5) && Math.min(...t.filter((_, i) => i % 3 === 2)) === -2, 'lipRampTriangles')
}

function LipRamp({ ramp }: { ramp: (typeof LIP_RAMPS)[number] }) {
  const gltf = useGLTF(import.meta.env.BASE_URL + 'models/' + ramp.model)
  const { geo, v, idx, mat } = useMemo(() => {
    const v = new Float32Array(lipRampTriangles(ramp))
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(v, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(v.length / 3 * 2).map((_, i) => v[Math.floor(i / 2) * 3 + (i % 2 ? 2 : 0)] / 1.2), 2)) // 위에서 내려다본 좌표로 무늬
    g.computeVertexNormals()
    let mat: THREE.Material = plainMaterial('#b9b7b1', { side: THREE.DoubleSide })
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || o.name !== ramp.mesh) return
      // 판 재질은 정점 색을 곱해 씀: 정점 색 평균을 재질 색으로
      const src = m.material as THREE.MeshStandardMaterial, col = m.geometry.getAttribute('color'), c = new THREE.Color(0, 0, 0)
      if (col) { for (let i = 0; i < col.count; i++) { c.r += col.getX(i); c.g += col.getY(i); c.b += col.getZ(i) } c.multiplyScalar(1 / col.count) } else c.set(1, 1, 1)
      const next = src.clone()
      next.vertexColors = false
      next.color.multiply(c)
      mat = next
    })
    return { geo: g, v, idx: new Uint32Array(v.length / 3).map((_, i) => i), mat }
  }, [gltf, ramp])
  return (
    <RigidBody type="fixed" colliders={false}>
      <TrimeshCollider args={[v, idx]} />
      <mesh geometry={geo} material={mat} receiveShadow />
    </RigidBody>
  )
}

// ---------- 계단 ----------

const RISER = 0.16, TREAD = 0.32

/**
 * OSM 계단(steps) 한 줄을 실제 단으로: 0.32m마다 그 자리 땅 높이를 0.16m 단위로 끊어 단 윗면으로 씀.
 * 땅이 가파른 곳은 단이 촘촘히, 평평한 곳은 같은 높이가 이어져 층계참이 됨 (땅을 따라가서 뜨거나 묻히지 않음)
 * 단마다 충돌 상자라 캐릭터가 한 단씩 올라감 (Player의 autostep)
 */
export function stairBoxes(points: XZ[]) {
  const pts = densify(points, TREAD)
  const h0 = heightAt(...pts[0])
  const q = (x: number, z: number) => h0 + Math.round((heightAt(x, z) - h0) / RISER) * RISER
  // 같은 높이로 이어지는 칸을 한 상자로 합침
  const runs: { a: XZ; b: XZ; top: number }[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1]
    const top = q((ax + bx) / 2, (az + bz) / 2)
    const last = runs[runs.length - 1]
    const sameDir = last && Math.abs(Math.atan2(bx - ax, bz - az) - Math.atan2(last.b[0] - last.a[0], last.b[1] - last.a[1])) < 0.01
    if (last && last.top === top && sameDir) last.b = pts[i + 1]
    else runs.push({ a: pts[i], b: pts[i + 1], top })
  }
  const h1 = heightAt(...pts[pts.length - 1])
  return {
    rise: h1 - h0, n: Math.round(Math.abs(h1 - h0) / RISER),
    geos: runs.map(({ a, b, top }) => {
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.02
      const bottom = Math.min(top, heightAt(mx, mz)) - 1.2 // 땅 아래까지 내려서 뜬 곳이 없게
      return new THREE.BoxGeometry(STEPS_W, top - bottom, len)
        .rotateY(Math.atan2(b[0] - a[0], b[1] - a[1]))
        .translate(mx, (top + bottom) / 2, mz)
    }),
  }
}

function Stairs({ steps }: { steps: PathData[] }) {
  const { geo, v, idx } = useMemo(() => {
    const parts = steps.flatMap((p) => stairBoxes(p.points).geos)
    if (!parts.length) return { geo: null, v: new Float32Array(), idx: new Uint32Array() }
    const geo = mergeSimple(parts.map((g) => g.toNonIndexed()))
    parts.forEach((g) => g.dispose())
    const v = geo.getAttribute('position').array as Float32Array
    return { geo, v, idx: new Uint32Array(v.length / 3).map((_, i) => i) }
  }, [steps])
  if (!v.length) return null
  return (
    <RigidBody type="fixed" colliders={false}>
      <TrimeshCollider args={[v, idx]} />
      <mesh geometry={geo!} material={plainMaterial("#b9b2a5")} castShadow receiveShadow />
    </RigidBody>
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
    const inBuilding = (x: number, z: number) => onModel(x, z) || buildings.some((b) => contains(b.footprint, x, z))
    const lamps: THREE.Matrix4[] = [], benches: THREE.Matrix4[] = []
    // 가로등: 보행로·교내 찻길 한쪽에 22m 간격 (고속도로·간선도로 제외)
    const lampLines = [...walks.map((p) => ({ p, w: WALK_W[p.kind] })), ...roads.filter((r) => ['service', 'residential', 'unclassified', 'tertiary'].includes(r.kind)).map((p) => ({ p, w: ROAD_W[p.kind] }))]
    for (const { p, w } of lampLines) walk(p.points, 22, 6, (x, z, dx, dz) => {
      const ox = x - dz * (w / 2 + 0.6), oz = z + dx * (w / 2 + 0.6)
      if (!inBuilding(ox, oz) && lamps.length < 700) lamps.push(mat(ox, heightAt(ox, oz), oz, Math.atan2(dz, -dx))) // 등이 길 쪽을 향하게
    })
    // 벤치: 보행로 반대편에 37m 간격
    for (const p of walks) walk(p.points, 37, 15, (x, z, dx, dz) => {
      const w = WALK_W[p.kind]
      const ox = x + dz * (w / 2 + 0.7), oz = z - dx * (w / 2 + 0.7)
      if (!inBuilding(ox, oz) && benches.length < 250) benches.push(mat(ox, heightAt(ox, oz), oz, Math.atan2(-dz, dx))) // 앉으면 길을 보게
    })
    // 산길 벤치 쉼터: 넓은 구간 양옆에 5m 간격, 길을 보게
    for (const p of walks.filter((p) => p.id === REST_ID)) walk(p.points, 5, 2.5, (x, z, dx, dz) => {
      for (const s of [1, -1]) {
        const o = WALK_W[p.kind] / 2 + 0.6, ox = x + dz * o * s, oz = z - dx * o * s
        benches.push(mat(ox, heightAt(ox, oz), oz, Math.atan2(-dz * s, dx * s)))
      }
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
      {monuments.map((p) => <Dragon key={p.id} x={p.at[0]} z={p.at[1]} />)}
      {HOOPS.map(([x, z, rotY]) => <Hoop key={`${x},${z}`} x={x} z={z} rotY={rotY} />)}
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
    <group position={[x, heightAt(x, z), z]} rotation-y={rotY}>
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
    <group position={[x, heightAt(x, z), z]}>
      <RigidBody type="fixed" colliders={false}><CylinderCollider args={[0.3, 3.2]} position={[0, 0.3, 0]} /></RigidBody>
      <mesh position={[0, 0.3, 0]} material={plainMaterial('#c9c3b6')} castShadow receiveShadow><cylinderGeometry args={[3.2, 3.4, 0.6, 24]} /></mesh>
      <mesh position={[0, 0.55, 0]} material={plainMaterial('#4f8fb0', { roughness: 0.05, metalness: 0.2 })}><cylinderGeometry args={[2.9, 2.9, 0.05, 24]} /></mesh>
      <mesh position={[0, 1, 0]} material={plainMaterial('#b8b1a3')} castShadow><cylinderGeometry args={[0.35, 0.5, 1.4, 10]} /></mesh>
      <mesh position={[0, 1.9, 0]} material={plainMaterial('#cfe6f2', { roughness: 0.05 })}><coneGeometry args={[0.6, 1, 10, 1, true]} /></mesh>
    </group>
  )
}

/** 용두리 용 동상: 돌 받침 위에 몸통이 S자로 솟고 머리가 앞(남쪽, 길 쪽)을 봄. 실제처럼 사람 키 몇 배 */
const DRAGON_BODY = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  [-3.2, 1.4, 1.2], [-2, 2.6, -0.8], [0, 2, -1.4], [1.8, 3.4, -0.4], [1.2, 5.2, 0.8], [-0.2, 6.6, 1.2], [0.2, 7.6, 2.4],
].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 48, 0.7, 10)
function Dragon({ x, z }: { x: number; z: number }) {
  const bronze = plainMaterial('#5f7d64', { metalness: 0.6, roughness: 0.45 })
  const gold = plainMaterial('#c9a44a', { metalness: 0.7, roughness: 0.35 })
  return (
    <group position={[x, heightAt(x, z), z]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[4.5, 0.75, 3]} position={[0, 0.75, 0]} />
        <CylinderCollider args={[4.5, 3.2]} position={[0, 6, 0.3]} />
      </RigidBody>
      <mesh position={[0, 0.35, 0]} material={plainMaterial('#8f8a80')} castShadow receiveShadow><boxGeometry args={[9, 0.7, 6]} /></mesh>
      <mesh position={[0, 1.05, 0]} material={plainMaterial('#a9a397')} castShadow receiveShadow><boxGeometry args={[7.4, 0.7, 4.6]} /></mesh>
      <group scale={1.3} position-y={-0.4}>
      <mesh geometry={DRAGON_BODY} material={bronze} castShadow />
      {/* 꼬리 끝, 머리(주둥이·뿔·눈) */}
      <mesh position={[-3.6, 1.3, 1.6]} rotation={[0, 0.6, 1.3]} material={bronze} castShadow><coneGeometry args={[0.6, 1.6, 8]} /></mesh>
      <group position={[0.2, 7.9, 2.7]} rotation-x={0.25}>
        <mesh material={bronze} castShadow><boxGeometry args={[1.6, 1.3, 1.8]} /></mesh>
        <mesh position={[0, -0.25, 1.4]} material={bronze} castShadow><boxGeometry args={[1.2, 0.8, 1.4]} /></mesh>
        {[-0.45, 0.45].map((s) => (
          <group key={s}>
            <mesh position={[s, 1, -0.6]} rotation-x={-0.6} material={gold} castShadow><coneGeometry args={[0.15, 1.3, 6]} /></mesh>
            <mesh position={[s * 1.25, 0.25, 0.5]} material={gold}><sphereGeometry args={[0.16, 8, 6]} /></mesh>
          </group>
        ))}
      </group>
      {/* 등지느러미 */}
      {[0.2, 0.35, 0.5, 0.65, 0.8].map((t) => {
        const p = DRAGON_BODY.parameters.path.getPointAt(t)
        return <mesh key={t} position={[p.x, p.y + 0.75, p.z]} material={gold} castShadow><coneGeometry args={[0.25, 0.7, 4]} /></mesh>
      })}
      </group>
    </group>
  )
}

/** 농구 골대: 기둥(로컬 -z 뒤쪽) + 백보드 + 림. 로컬 +z가 코트 쪽 */
function Hoop({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  return (
    <group position={[x, heightAt(x, z), z]} rotation-y={rotY}>
      <RigidBody type="fixed" colliders={false}><CylinderCollider args={[1.6, 0.12]} position={[0, 1.6, -1]} /></RigidBody>
      <mesh position={[0, 1.6, -1]} material={plainMaterial('#2f4a7a', { metalness: 0.5 })} castShadow><cylinderGeometry args={[0.1, 0.12, 3.2, 8]} /></mesh>
      <mesh position={[0, 3.1, -0.5]} material={plainMaterial('#2f4a7a', { metalness: 0.5 })}><boxGeometry args={[0.08, 0.08, 1]} /></mesh>
      <mesh position={[0, 3.3, 0]} material={plainMaterial('#f4f4f0')} castShadow><boxGeometry args={[1.8, 1.05, 0.06]} /></mesh>
      <mesh position={[0, 3.05, 0.26]} rotation-x={Math.PI / 2} material={plainMaterial('#e0582a', { metalness: 0.4 })}><torusGeometry args={[0.23, 0.02, 6, 16]} /></mesh>
    </group>
  )
}

/** 차단기: 기둥 + 빨강·흰 줄무늬 막대(길을 가로지름) */
function LiftGate({ x, z, rotY, length }: { x: number; z: number; rotY: number; length: number }) {
  const n = Math.max(2, Math.round(length / 0.8))
  return (
    <group position={[x, heightAt(x, z), z]} rotation-y={rotY}>
      <mesh position={[0, 0.5, 0]} material={plainMaterial('#e3c43c')} castShadow><boxGeometry args={[0.5, 1, 0.5]} /></mesh>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[0, 1, -(i + 0.5) * (length / n)]} material={plainMaterial(i % 2 ? '#f4f4f0' : '#d23a2f')}>
          <boxGeometry args={[0.08, 0.08, length / n]} />
        </mesh>
      ))}
    </group>
  )
}
