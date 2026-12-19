// 건물 모델링 공용 도구. 좌표는 월드 미터: x=동쪽, z=남쪽, y=위. footprint = [[x,z], ...]
// 개별 건물 파일(custom/*.tsx)은 이 파일의 함수·컴포넌트만 조합해서 만든다.
import { useMemo } from 'react'
import * as THREE from 'three'

export type XZ = [number, number]
export type Building = {
  id: string
  name: string | null
  height: number
  heightSource: string
  roofColor?: string // 위성사진에서 뽑은 지붕 평균 색
  footprint: XZ[]
}

// ---------- 다각형 도구 ----------

/** 닫힘 점(처음=끝) 제거 + 위에서 볼 때 일정한 방향으로 정렬 */
export function ring(fp: XZ[]): XZ[] {
  let r = fp.slice()
  const [a, b] = [r[0], r[r.length - 1]]
  if (r.length > 1 && a[0] === b[0] && a[1] === b[1]) r.pop()
  if (signedArea(r) > 0) r = r.reverse()
  return r
}
export function signedArea(r: XZ[]) {
  let s = 0
  for (let i = 0; i < r.length; i++) {
    const [x1, z1] = r[i], [x2, z2] = r[(i + 1) % r.length]
    s += x1 * z2 - x2 * z1
  }
  return s / 2
}
export function centroid(fp: XZ[]): XZ {
  const r = ring(fp)
  return [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length]
}
export function bounds(fp: XZ[]) {
  const xs = fp.map((p) => p[0]), zs = fp.map((p) => p[1])
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }
}
/** 다각형을 d미터 안쪽으로 줄임 (d<0이면 바깥으로). 오목한 모양에서 너무 크게 주면 꼬일 수 있음 */
export function inset(fp: XZ[], d: number): XZ[] {
  const r = ring(fp)
  const n = r.length
  return r.map((p, i) => {
    const a = r[(i - 1 + n) % n], c = r[(i + 1) % n]
    const n1 = inwardNormal(a, p), n2 = inwardNormal(p, c)
    let mx = n1[0] + n2[0], mz = n1[1] + n2[1]
    const len = Math.hypot(mx, mz) || 1
    mx /= len; mz /= len
    const cos = mx * n1[0] + mz * n1[1]
    const k = d / Math.max(cos, 0.3) // 뾰족한 모서리에서 과하게 튀지 않게 제한
    return [p[0] + mx * k, p[1] + mz * k] as XZ
  })
}
function inwardNormal(a: XZ, b: XZ): XZ {
  // ring()의 방향 기준으로 안쪽을 향하는 법선
  const ex = b[0] - a[0], ez = b[1] - a[1]
  const l = Math.hypot(ex, ez) || 1
  return [-ez / l, ex / l].map((v) => -v) as XZ
}
/** i번째 변(r[i]→r[i+1])의 중점, 길이, 바깥을 향하는 회전(rotationY: 로컬 +z가 바깥) */
export function edge(fp: XZ[], i: number) {
  const r = ring(fp)
  const a = r[i % r.length], b = r[(i + 1) % r.length]
  const mid: XZ = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const n = inwardNormal(a, b)
  const outward: XZ = [-n[0], -n[1]]
  return { a, b, mid, length, outward, rotationY: Math.atan2(outward[0], outward[1]), along: Math.atan2(b[0] - a[0], b[1] - a[1]) }
}
/** 길이 순으로 정렬한 변 번호 목록 (가장 긴 변 = 보통 정면) */
export function edgesByLength(fp: XZ[]) {
  const r = ring(fp)
  return r.map((_, i) => i).sort((i, j) => edge(r, j).length - edge(r, i).length)
}
/** 점이 다각형 안에 있는지 */
export function contains(fp: XZ[], x: number, z: number) {
  let c = false
  for (let i = 0, j = fp.length - 1; i < fp.length; j = i++) {
    const [xi, zi] = fp[i], [xj, zj] = fp[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
  }
  return c
}

// ---------- 지오메트리 ----------

/** 외벽(옆면). uv: u=둘레 길이(m), v=높이(m) → 창문 텍스처가 실제 크기로 반복됨 */
export function wallsGeometry(fp: XZ[], bottom: number, top: number, flip = false) {
  const r = ring(fp)
  const pos: number[] = [], uv: number[] = []
  let u = 0
  for (let i = 0; i < r.length; i++) {
    const [px, pz] = r[i], [qx, qz] = r[(i + 1) % r.length]
    const len = Math.hypot(qx - px, qz - pz)
    const P = [px, bottom, pz], Q = [qx, bottom, qz], Qt = [qx, top, qz], Pt = [px, top, pz]
    const tris = flip ? [P, Qt, Q, P, Pt, Qt] : [P, Q, Qt, P, Qt, Pt]
    const uvs = flip ? [[u, bottom], [u + len, top], [u + len, bottom], [u, bottom], [u, top], [u + len, top]] : [[u, bottom], [u + len, bottom], [u + len, top], [u, bottom], [u + len, top], [u, top]]
    tris.forEach((v) => pos.push(...v))
    uvs.forEach((v) => uv.push(...v))
    u += len
  }
  return finish(pos, uv)
}
/** 평평한 지붕/바닥 면 (위를 향함) */
export function capGeometry(fp: XZ[], y: number) {
  const r = ring(fp)
  const tris = THREE.ShapeUtils.triangulateShape(r.map(([x, z]) => new THREE.Vector2(x, z)), [])
  const pos: number[] = [], uv: number[] = []
  for (const t of tris) {
    const [a, b, c] = t.map((i) => r[i])
    // 위(+y)를 보도록 감기 방향 맞춤
    const ny = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])
    for (const p of ny >= 0 ? [a, b, c] : [a, c, b]) { pos.push(p[0], y, p[1]); uv.push(p[0], p[1]) }
  }
  return finish(pos, uv)
}
/** 아래 링(bottom 높이)과 안쪽으로 줄인 위 링을 잇는 경사 지붕 + 꼭대기 평면 */
export function slopedRoofGeometry(fp: XZ[], base: number, rise: number, insetBy: number) {
  const lo = ring(fp), hi = inset(lo, insetBy)
  const pos: number[] = [], uv: number[] = []
  for (let i = 0; i < lo.length; i++) {
    const j = (i + 1) % lo.length
    const A = [lo[i][0], base, lo[i][1]], B = [lo[j][0], base, lo[j][1]], C = [hi[j][0], base + rise, hi[j][1]], D = [hi[i][0], base + rise, hi[i][1]]
    ;[A, B, C, A, C, D].forEach((v) => { pos.push(...v); uv.push(v[0], v[2]) })
  }
  const roof = finish(pos, uv)
  const top = capGeometry(hi, base + rise)
  const merged = mergeSimple([roof, top])
  roof.dispose(); top.dispose()
  return merged
}
function finish(pos: number[], uv: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}
/** 같은 속성(position, normal, uv)의 비인덱스 지오메트리 합치기 */
export function mergeSimple(geos: THREE.BufferGeometry[]) {
  const out = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'uv']) {
    const size = geos[0].getAttribute(name).itemSize
    const total = geos.reduce((s, g) => s + g.getAttribute(name).array.length, 0)
    const arr = new Float32Array(total)
    let o = 0
    for (const g of geos) { arr.set(g.getAttribute(name).array as Float32Array, o); o += g.getAttribute(name).array.length }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size))
  }
  return out
}

// ---------- 재질 (같은 설정은 하나를 공유해서 성능 유지) ----------

const cache = new Map<string, THREE.Material>()
export type FacadeOpts = {
  wall?: string // 벽 색
  glass?: string // 창 색
  frame?: string // 창틀/띠 색
  floorH?: number // 층 높이(m)
  winW?: number // 창 하나+기둥 폭(m)
  ratio?: number // 창이 차지하는 가로 비율 0~1 (1에 가까울수록 유리 커튼월)
  band?: number // 창 세로 비율 0~1
  /**
   * 외벽 종류
   * - punched: 벽에 창이 하나씩 뚫린 일반 건물 (기본)
   * - strip: 층마다 가로로 길게 이어진 띠창
   * - curtain: 전면 유리 커튼월 (frame = 멀리언 색)
   * - brick: 벽돌 벽(wall=벽돌색, mortar=줄눈색) + 개별 창
   * - stone: 석재 판 줄눈이 보이는 벽 + 개별 창
   */
  style?: 'punched' | 'strip' | 'curtain' | 'brick' | 'stone'
  mortar?: string // brick/stone 줄눈 색
  slab?: string // 층마다 바닥 슬래브 띠 색 (없으면 안 그림)
}
export function facadeMaterial(o: FacadeOpts = {}) {
  const { wall = '#e6e1d6', glass = '#4e6680', frame = '#c9c3b6', floorH = 3.6, winW = 3, ratio = 0.55, band = 0.5, style = 'punched', mortar = '#d9d2c5', slab } = o
  const key = `f|${wall}|${glass}|${frame}|${floorH}|${winW}|${ratio}|${band}|${style}|${mortar}|${slab}`
  if (!cache.has(key)) {
    const S = 128 // 셀 하나(창 폭 winW × 층 높이 floorH)를 128px로 그림. 캔버스 위쪽 = 층의 위쪽
    const c = document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d')!
    g.fillStyle = wall; g.fillRect(0, 0, S, S)
    if (style === 'brick') {
      const rows = Math.round(floorH / 0.2) // 벽돌 한 단 ≈ 0.2m
      const rh = S / rows, bw = S / Math.max(1, Math.round(winW / 0.4))
      g.fillStyle = mortar
      for (let r = 0; r < rows; r++) {
        g.fillRect(0, r * rh, S, 1)
        for (let x = (r % 2) * (bw / 2); x < S; x += bw) g.fillRect(x, r * rh, 1, rh)
      }
    } else if (style === 'stone') {
      g.fillStyle = mortar
      for (let r = 0; r < 3; r++) g.fillRect(0, (r * S) / 3, S, 1.5)
      g.fillRect(0, 0, 1.5, S); g.fillRect(S / 2, 0, 1.5, S)
    }
    const glassRect = (x: number, y: number, w: number, h: number) => {
      g.fillStyle = glass; g.fillRect(x, y, w, h)
      const grad = g.createLinearGradient(0, y, 0, y + h) // 유리 반사
      grad.addColorStop(0, 'rgba(255,255,255,0.22)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.04)'); grad.addColorStop(1, 'rgba(0,0,0,0.1)')
      g.fillStyle = grad; g.fillRect(x, y, w, h)
    }
    if (style === 'curtain') {
      glassRect(0, 0, S, S)
      g.fillStyle = frame
      g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S); g.fillRect(S / 2 - 1, 0, 2, S) // 멀리언
    } else if (style === 'strip') {
      const h = S * band, y = (S - h) / 2
      g.fillStyle = frame; g.fillRect(0, y - 3, S, h + 6)
      glassRect(0, y, S, h)
      g.fillStyle = frame; g.fillRect(0, y, 2, h); g.fillRect(S / 2, y, 2, h)
    } else {
      const w = S * ratio, h = S * band, x = (S - w) / 2, y = (S - h) / 2
      g.fillStyle = frame; g.fillRect(x - 3, y - 3, w + 6, h + 6)
      glassRect(x, y, w, h)
      g.fillStyle = frame; g.fillRect(x + w / 2 - 1, y, 2, h) // 창 가운데 문살
      g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x - 3, y + h + 3, w + 6, 2) // 창턱 그림자
    }
    if (slab) { g.fillStyle = slab; g.fillRect(0, S - S * 0.07, S, S * 0.07) }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(1 / winW, 1 / floorH)
    tex.anisotropy = 8
    const shiny = style === 'curtain'
    cache.set(key, new THREE.MeshStandardMaterial({ map: tex, roughness: shiny ? 0.25 : 0.85, metalness: shiny ? 0.3 : 0 }))
  }
  return cache.get(key)!
}
export function plainMaterial(color: string, opts: { side?: THREE.Side; roughness?: number; metalness?: number } = {}) {
  const key = `p|${color}|${opts.side ?? 0}|${opts.roughness ?? 0.9}|${opts.metalness ?? 0}`
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, side: opts.side ?? THREE.FrontSide, roughness: opts.roughness ?? 0.9, metalness: opts.metalness ?? 0 }))
  return cache.get(key)!
}

// ---------- 컴포넌트 ----------

type MassProps = {
  footprint: XZ[]
  bottom?: number
  top: number
  facade?: FacadeOpts
  roof?: string // 지붕 색
  parapet?: number // 옥상 난간 높이(m), 0이면 없음
}
/** 기본 덩어리: 창문 외벽 + 평지붕 + 옥상 난간. 층별로 쌓거나 줄여서 여러 개 조합 가능 */
export function Mass({ footprint, bottom = 0, top, facade, roof = '#9a968e', parapet = 1 }: MassProps) {
  const walls = useMemo(() => wallsGeometry(footprint, bottom, top), [footprint, bottom, top])
  const cap = useMemo(() => capGeometry(footprint, top), [footprint, top])
  const par = useMemo(() => (parapet > 0 ? wallsGeometry(footprint, top, top + parapet) : null), [footprint, top, parapet])
  return (
    <group>
      <mesh geometry={walls} material={facadeMaterial(facade)} castShadow receiveShadow />
      <mesh geometry={cap} material={plainMaterial(roof)} receiveShadow />
      {par && <mesh geometry={par} material={plainMaterial(facade?.wall ?? '#e6e1d6', { side: THREE.DoubleSide })} castShadow />}
    </group>
  )
}
/** 경사 지붕(모임지붕 근사). rise=지붕 높이, insetBy=꼭대기가 안쪽으로 들어가는 거리 */
export function SlopedRoof({ footprint, base, rise, insetBy, color = '#7a4b3a' }: { footprint: XZ[]; base: number; rise: number; insetBy: number; color?: string }) {
  const g = useMemo(() => slopedRoofGeometry(footprint, base, rise, insetBy), [footprint, base, rise, insetBy])
  return <mesh geometry={g} material={plainMaterial(color)} castShadow receiveShadow />
}
/** 회전된 상자. position은 상자 중심, rotationY는 edge().rotationY 등을 그대로 넣으면 됨 */
export function Box({ position, size, rotationY = 0, color = '#cfc8ba' }: { position: [number, number, number]; size: [number, number, number]; rotationY?: number; color?: string }) {
  return (
    <mesh position={position} rotation-y={rotationY} material={plainMaterial(color)} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  )
}
/** 변 i의 가운데에 출입구(캐노피 + 유리문). width=문 폭 */
export function Entrance({ footprint, edgeIndex, width = 6, height = 3.2, at = 0.5, color = '#8d8f93' }: { footprint: XZ[]; edgeIndex: number; width?: number; height?: number; at?: number; color?: string }) {
  const e = edge(footprint, edgeIndex)
  const x = e.a[0] + (e.b[0] - e.a[0]) * at, z = e.a[1] + (e.b[1] - e.a[1]) * at
  return (
    <group position={[x, 0, z]} rotation-y={e.rotationY}>
      <Box position={[0, height + 0.15, 1.5]} size={[width + 2, 0.3, 3]} color={color} />
      <Box position={[-(width / 2 + 0.8), height / 2, 2.8]} size={[0.3, height, 0.3]} color={color} />
      <Box position={[width / 2 + 0.8, height / 2, 2.8]} size={[0.3, height, 0.3]} color={color} />
      <mesh position={[0, height / 2, 0.06]} material={plainMaterial('#2c3e50', { roughness: 0.2, metalness: 0.3 })}>
        <planeGeometry args={[width, height]} />
      </mesh>
    </group>
  )
}
