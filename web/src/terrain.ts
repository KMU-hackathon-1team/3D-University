// 지형 높이 공유: App이 terrain.json을 받아 setTerrain 한 뒤 모든 장면 요소가 heightAt으로 바닥 높이를 읽음
export type Terrain = { nx: number; nz: number; pad: number; cellX: number; cellZ: number; heights: number[]; sea?: number; source?: string; scale?: number }

let T: Terrain | null = null
let W = 0
/** 고도차 배율: AWS 고도 데이터의 높이차가 실제보다 커 보여서 줄임 (1 = 원본). 건물 바닥·계단·길은 이 값을 따라 다시 계산됨.
 *  지형 파일에 scale이 있으면 그 값 (terrain-kmu.json은 건물 모델 높이에 맞춰져 있어 1) */
export const TERRAIN_SCALE = 0.8

export function setTerrain(t: Terrain, flats: [number, number][][] = []) {
  const k = t.scale ?? TERRAIN_SCALE
  T = { ...t, scale: k, heights: t.heights.map((h) => h * k) } // 높이는 bbox 최저점이 0
  W = t.nx + 1 + 2 * t.pad
  for (const f of flats) flatten(f)
}

/**
 * 고도 데이터(약 30m 해상도)는 운동장·코트 같은 평지도 비탈로 나옴: 영역 안을 평균 높이로 평평하게,
 * 바깥 BLEND m 안쪽은 원래 경사로 자연스럽게 이어지게 섞음
 */
const BLEND = 10
function flatten(poly: [number, number][], at?: number) {
  const t = T!, H = t.nz + 1 + 2 * t.pad
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1])
  const i0 = Math.max(0, Math.floor((Math.min(...xs) - BLEND) / t.cellX + t.nx / 2 + t.pad)), i1 = Math.min(W - 1, Math.ceil((Math.max(...xs) + BLEND) / t.cellX + t.nx / 2 + t.pad))
  const j0 = Math.max(0, Math.floor((Math.min(...zs) - BLEND) / t.cellZ + t.nz / 2 + t.pad)), j1 = Math.min(H - 1, Math.ceil((Math.max(...zs) + BLEND) / t.cellZ + t.nz / 2 + t.pad))
  let sum = 0, n = 0
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inside(poly, gridX(i), gridZ(j))) { sum += t.heights[j * W + i]; n++ }
  if (!n) return
  const level = at ?? sum / n
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const x = gridX(i), z = gridZ(j)
      const d = inside(poly, x, z) ? 0 : edgeDist(poly, x, z)
      if (d >= BLEND) continue
      const w = 1 - d / BLEND, k = j * W + i
      t.heights[k] = t.heights[k] * (1 - w * w * (3 - 2 * w)) + level * (w * w * (3 - 2 * w))
    }
}
function inside(poly: [number, number][], x: number, z: number) {
  let c = false
  for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
    const [xa, za] = poly[a], [xb, zb] = poly[b]
    if (za > z !== zb > z && x < ((xb - xa) * (z - za)) / (zb - za) + xa) c = !c
  }
  return c
}
function edgeDist(poly: [number, number][], x: number, z: number) {
  let m = Infinity
  for (let a = 0; a < poly.length - 1; a++) {
    const [ax, az] = poly[a], [bx, bz] = poly[a + 1]
    const vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz || 1
    const u = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L))
    m = Math.min(m, Math.hypot(x - ax - u * vx, z - az - u * vz))
  }
  return m
}
/** 운동장처럼 완전 평지 + 둘레 땅(=주변 길) 높이와 같게: 외곽선 위 평균 높이로 안을 평평하게 */
export function flattenToEdge(poly: [number, number][]) {
  const pts = densify([...poly, poly[0]], 2)
  flatten(poly, pts.reduce((s, [x, z]) => s + heightAt(x, z), 0) / pts.length)
}
/** 격자점 (x, z)의 땅을 y 이하로 (모델 부지 면 아래로 넣기) */
export function sinkTo(points: [number, number, number][]) {
  const t = T!
  for (const [x, z, y] of points) {
    const k = Math.round(z / t.cellZ + t.nz / 2 + t.pad) * W + Math.round(x / t.cellX + t.nx / 2 + t.pad)
    if (t.heights[k] !== undefined) t.heights[k] = Math.min(t.heights[k], y)
  }
}
export const terrain = () => T!

/** 격자 (i, j)는 bbox 왼쪽 위 모서리에서 pad칸 바깥이 0 */
export const gridX = (i: number) => (i - T!.pad - T!.nx / 2) * T!.cellX
export const gridZ = (j: number) => (j - T!.pad - T!.nz / 2) * T!.cellZ

/** (x, z) 지점의 땅 높이 (양선형 보간). 격자 밖이면 가장자리 값 */
export function heightAt(x: number, z: number) {
  if (!T) return 0
  const H = T.nz + 1 + 2 * T.pad
  const fi = Math.min(W - 1.001, Math.max(0, x / T.cellX + T.nx / 2 + T.pad))
  const fj = Math.min(H - 1.001, Math.max(0, z / T.cellZ + T.nz / 2 + T.pad))
  const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j
  const h = T.heights
  return h[j * W + i] * (1 - u) * (1 - v) + h[j * W + i + 1] * u * (1 - v) + h[(j + 1) * W + i] * (1 - u) * v + h[(j + 1) * W + i + 1] * u * v
}

/** 외곽선에서 가장 낮은 땅 높이 (꼭짓점 + 변 위 4m 간격) */
export function lowestUnder(fp: [number, number][]) {
  let min = Infinity
  for (let k = 0; k < fp.length; k++) {
    const [ax, az] = fp[k], [bx, bz] = fp[(k + 1) % fp.length]
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4))
    for (let s = 0; s < n; s++) min = Math.min(min, heightAt(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n))
  }
  return min
}
export function highestUnder(fp: [number, number][]) {
  let max = -Infinity
  for (let k = 0; k < fp.length; k++) {
    const [ax, az] = fp[k], [bx, bz] = fp[(k + 1) % fp.length]
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4))
    for (let s = 0; s < n; s++) max = Math.max(max, heightAt(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n))
  }
  return max
}
/** 건물 1층 바닥 높이: 외곽선 아래 가장 높은 땅 (비탈 위쪽에서도 1층이 묻히지 않게). 낮은 쪽은 기단 벽으로 땅까지 내림 */
export const buildingBase = highestUnder

/** 폴리라인을 step(m) 이하 간격으로 촘촘하게: 지형을 따라 휘게 하려고 */
export function densify(points: [number, number][], step = 3) {
  const out: [number, number][] = [points[0]]
  for (let k = 1; k < points.length; k++) {
    const [ax, az] = points[k - 1], [bx, bz] = points[k]
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step))
    for (let s = 1; s <= n; s++) out.push([ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n])
  }
  return out
}

/** 평평하게 만든 지오메트리의 모든 꼭짓점을 땅 높이만큼 올림 */
export function drape<G extends { getAttribute(n: string): { array: ArrayLike<number> & { [i: number]: number }; needsUpdate: boolean } }>(g: G) {
  const p = g.getAttribute('position')
  const a = p.array
  for (let i = 0; i < a.length; i += 3) a[i + 1] += heightAt(a[i], a[i + 2])
  p.needsUpdate = true
  return g
}

/**
 * 길 띠(폭 w) 아래 땅을 길 높이로: 가운데선 높이를 길 따라 ±8m 평균으로 다듬고, 폭 안은 그 높이(가로로 평평), 바깥 SIDE m는 원래 땅으로 섞음.
 * 여러 길이 겹치는 곳(교차로)은 가중 평균
 */
const SIDE = 4
export function carveCorridors(lines: { points: [number, number][]; w: number }[]) {
  const t = T!, H = t.nz + 1 + 2 * t.pad, h0 = t.heights.slice()
  const sum = new Float32Array(h0.length), sw = new Float32Array(h0.length), mw = new Float32Array(h0.length)
  for (const { points, w } of lines) {
    const p = densify(points, 2), raw = p.map(([x, z]) => heightAt(x, z))
    const hc = raw.map((_, k) => { let s = 0, n = 0; for (let d = -4; d <= 4; d++) if (raw[k + d] !== undefined) { s += raw[k + d]; n++ } return s / n })
    const half = w / 2 + 0.3, R = half + SIDE
    for (let k = 0; k < p.length - 1; k++) {
      const [ax, az] = p[k], [bx, bz] = p[k + 1], vx = bx - ax, vz = bz - az, L = vx * vx + vz * vz || 1
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R) / t.cellX + t.nx / 2 + t.pad)), i1 = Math.min(W - 1, Math.ceil((Math.max(ax, bx) + R) / t.cellX + t.nx / 2 + t.pad))
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - R) / t.cellZ + t.nz / 2 + t.pad)), j1 = Math.min(H - 1, Math.ceil((Math.max(az, bz) + R) / t.cellZ + t.nz / 2 + t.pad))
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = gridX(i), z = gridZ(j), u = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L))
          const d = Math.hypot(x - ax - u * vx, z - az - u * vz)
          if (d >= R) continue
          const f = d <= half ? 1 : 1 - (d - half) / SIDE, wgt = f * f * (3 - 2 * f), c = j * W + i
          sum[c] += wgt * (hc[k] + (hc[k + 1] - hc[k]) * u); sw[c] += wgt; mw[c] = Math.max(mw[c], wgt)
        }
    }
  }
  for (let c = 0; c < h0.length; c++) if (sw[c] > 0) t.heights[c] = h0[c] * (1 - mw[c]) + (sum[c] / sw[c]) * mw[c]
}

/**
 * GLB 부지(마당·도로·계단) 윗면에 땅을 맞춤. tris: 월드 좌표 삼각형 (9개 값씩)
 * - 덮인 격자점: 그 자리 가장 낮은 위 향한 면보다 FIT_SINK 아래 (부지가 땅 위에 뜨거나 땅이 부지를 뚫지 않게)
 * - 덮인 곳 바로 옆 한 칸은 같은 높이 (경계 틈 없음), 그 바깥 FIT_RINGS 칸은 원래 땅으로 부드럽게
 */
const FIT_SINK = 0.12, FIT_RINGS = 5
let site: Uint8Array | null = null
/** (x, z)가 GLB 부지 위인지 (fitToSurfaces 뒤에만 의미 있음) */
export function onSite(x: number, z: number) {
  if (!site || !T) return false
  const i = Math.round(x / T.cellX + T.nx / 2 + T.pad), j = Math.round(z / T.cellZ + T.nz / 2 + T.pad)
  return i >= 0 && j >= 0 && i < W && !!site[j * W + i]
}
let body: Uint8Array | null = null
/** (x, z)가 GLB 모델(부지·모델 도로·건물 본체) 위나 안인지: 우리 길을 그리지 않을 곳 */
export function onModel(x: number, z: number) {
  if (!site || !body || !T) return false
  const i = Math.round(x / T.cellX + T.nx / 2 + T.pad), j = Math.round(z / T.cellZ + T.nz / 2 + T.pad), c = j * W + i
  return i >= 0 && j >= 0 && i < W && (!!site[c] || !!body[c])
}
/** 삼각형들이 덮는 격자점마다 put(i, j, 높이). upOnly면 누운 면만 */
function raster(tris: ArrayLike<number>, upOnly: boolean, put: (i: number, j: number, y: number) => void) {
  const t = T!
  const fi = (x: number) => x / t.cellX + t.nx / 2 + t.pad, fj = (z: number) => z / t.cellZ + t.nz / 2 + t.pad
  for (let k = 0; k + 8 < tris.length; k += 9) {
    const ax = tris[k], ay = tris[k + 1], az = tris[k + 2], bx = tris[k + 3], by = tris[k + 4], bz = tris[k + 5], cx = tris[k + 6], cy = tris[k + 7], cz = tris[k + 8]
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az
    const ny = uz * vx - ux * vz, nl = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx)
    if (!nl || (upOnly && Math.abs(ny) / nl < 0.5)) continue // 벽·옆면은 빼고 바닥처럼 누운 면만
    // 격자보다 작은 삼각형도 빠지지 않게 무게중심을 가까운 격자점에
    put(Math.round(fi((ax + bx + cx) / 3)), Math.round(fj((az + bz + cz) / 3)), (ay + by + cy) / 3)
    const i0 = Math.ceil(fi(Math.min(ax, bx, cx))), i1 = Math.floor(fi(Math.max(ax, bx, cx)))
    const j0 = Math.ceil(fj(Math.min(az, bz, cz))), j1 = Math.floor(fj(Math.max(az, bz, cz)))
    const det = ux * vz - uz * vx
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const px = gridX(i) - ax, pz = gridZ(j) - az
        const s = (px * vz - pz * vx) / det, r = (ux * pz - uz * px) / det
        if (s >= -1e-4 && r >= -1e-4 && s + r <= 1 + 1e-4) put(i, j, ay + s * uy + r * vy)
      }
  }
}
/** bodyTris: 건물 본체 삼각형 (땅은 안 맞추고 onModel 범위에만 넣음) */
export function fitToSurfaces(tris: ArrayLike<number>, bodyTris: ArrayLike<number> = []) {
  const t = T!, H = t.nz + 1 + 2 * t.pad, N = W * H, h = t.heights
  const top = new Float32Array(N).fill(Infinity)
  const inGrid = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < H
  raster(tris, true, (i, j, y) => { if (inGrid(i, j)) { const c = j * W + i; if (y < top[c]) top[c] = y } })
  body = new Uint8Array(N)
  raster(bodyTris, false, (i, j) => { if (inGrid(i, j)) body![j * W + i] = 1 })
  // 덮인 점은 높이차(d), 바깥은 고리 단위로 이웃 평균을 퍼뜨림
  const d = new Float32Array(N), ring = new Int8Array(N).fill(-1)
  let front: number[] = []
  for (let c = 0; c < N; c++) if (top[c] < Infinity) { d[c] = top[c] - FIT_SINK - h[c]; ring[c] = 0; front.push(c) }
  for (let r = 1; r <= FIT_RINGS + 1 && front.length; r++) {
    const next: number[] = []
    for (const c of front) for (const n of [c - 1, c + 1, c - W, c + W]) {
      if (n < 0 || n >= N || ring[n] !== -1 || Math.abs((n % W) - (c % W)) > 1) continue
      ring[n] = r; next.push(n)
    }
    for (const n of next) {
      let s = 0, m = 0
      for (const q of [n - 1, n + 1, n - W, n + W]) if (q >= 0 && q < N && ring[q] === r - 1 && Math.abs((q % W) - (n % W)) <= 1) { s += d[q]; m++ }
      d[n] = s / m
    }
    front = next
  }
  site = new Uint8Array(N)
  for (let c = 0; c < N; c++) {
    if (ring[c] === 0) site[c] = 1
    if (ring[c] < 0) continue
    const f = ring[c] <= 1 ? 1 : 1 - (ring[c] - 1) / (FIT_RINGS + 1), w = f * f * (3 - 2 * f)
    // 덮인 곳은 원래 땅이 부지보다 낮아도 높아도 부지 아래로. 둘레는 섞기
    h[c] += d[c] * w
  }
}
