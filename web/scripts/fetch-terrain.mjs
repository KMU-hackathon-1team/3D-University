// 지형 높이: AWS Terrain Tiles(Terrarium, 원본 SRTM 등 약 30m 해상도)를 받아 격자 높이로 저장 → public/data/terrain.json
// 실행: cd web && node scripts/fetch-terrain.mjs (meta.json의 bbox·원점 사용)
// 격자: bbox 안쪽은 정확히 NX×NZ 칸, 바깥으로 PAD칸 여유(바깥 초록 땅용). 높이는 bbox 안 최저점이 0
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const DATA = path.resolve(import.meta.dirname, '../public/data')
const meta = JSON.parse(await fs.readFile(path.join(DATA, 'meta.json'), 'utf8'))
const { origin, sizeX, sizeZ } = meta
const Z = 15
const CELL = 4, PAD = 30
const NX = Math.round(sizeX / CELL), NZ = Math.round(sizeZ / CELL)
const cx = sizeX / NX, cz = sizeZ / NZ

const mPerLat = 111320, mPerLon = 111320 * Math.cos((origin.lat * Math.PI) / 180)
const toLatLon = (x, z) => [origin.lat - z / mPerLat, origin.lon + x / mPerLon]
// 경위도 → 줌 Z의 전역 픽셀 좌표 (웹 메르카토르)
const toPx = (lat, lon) => {
  const n = 2 ** Z * 256, s = Math.sin((lat * Math.PI) / 180)
  return [((lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]
}

const tiles = new Map()
async function tile(tx, ty) {
  const k = `${tx}/${ty}`
  if (!tiles.has(k)) {
    let buf
    for (let i = 0; i < 4 && !buf; i++) {
      try {
        const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`, { headers: { 'User-Agent': '3D-University-hackathon/0.1' } })
        if (r.ok) buf = Buffer.from(await r.arrayBuffer())
      } catch (e) { console.warn(e.message) }
    }
    if (!buf) throw new Error('tile failed ' + k)
    const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    // 바이트를 먼저 높이로 바꾼 뒤 보간 (RGB를 보간하면 값이 깨짐)
    const h = new Float32Array(info.width * info.height)
    for (let i = 0; i < h.length; i++) h[i] = data[i * 3] * 256 + data[i * 3 + 1] + data[i * 3 + 2] / 256 - 32768
    // 타일 27943/12683처럼 한 줄 전체가 깨진(음수) 픽셀이 있음: 정상인 이웃 값으로 번져 채움
    for (let left = true; left; ) {
      left = false
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          if (h[y * 256 + x] >= -10) continue
          const nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < 256 && b < 256).map(([a, b]) => h[b * 256 + a]).filter((v) => v >= -10)
          if (nb.length) h[y * 256 + x] = nb.reduce((p, q) => p + q) / nb.length
          else left = true
        }
    }
    tiles.set(k, h)
  }
  return tiles.get(k)
}
async function elev(px, py) {
  const x0 = Math.floor(px - 0.5), y0 = Math.floor(py - 0.5), fx = px - 0.5 - x0, fy = py - 0.5 - y0
  const at = async (x, y) => (await tile(Math.floor(x / 256), Math.floor(y / 256)))[(y % 256) * 256 + (x % 256)]
  const [a, b, c, d] = await Promise.all([at(x0, y0), at(x0 + 1, y0), at(x0, y0 + 1), at(x0 + 1, y0 + 1)])
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
}

const W = NX + 1 + 2 * PAD, H = NZ + 1 + 2 * PAD
const raw = new Float32Array(W * H)
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const x = -sizeX / 2 + (i - PAD) * cx, z = -sizeZ / 2 + (j - PAD) * cz
    raw[j * W + i] = await elev(...toPx(...toLatLon(x, z)))
  }
// 원본 해상도(약 30m)의 계단 무늬를 없애려고 가볍게 평활화 (3×3 평균 2번)
let h = raw
for (let pass = 0; pass < 2; pass++) {
  const o = new Float32Array(W * H)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      let s = 0, n = 0
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj
        if (ii >= 0 && jj >= 0 && ii < W && jj < H) { s += h[jj * W + ii]; n++ }
      }
      o[j * W + i] = s / n
    }
  h = o
}
let min = Infinity, max = -Infinity
for (let j = PAD; j <= PAD + NZ; j++) for (let i = PAD; i <= PAD + NX; i++) { min = Math.min(min, h[j * W + i]); max = Math.max(max, h[j * W + i]) }
if (!(max - min < 300 && max - min > 1)) throw new Error(`이상한 고도 범위 ${min}..${max}`)
await fs.writeFile(path.join(DATA, 'terrain.json'), JSON.stringify({
  nx: NX, nz: NZ, pad: PAD, cellX: cx, cellZ: cz, sea: +min.toFixed(1), source: 'AWS Terrain Tiles (Terrarium) z' + Z,
  heights: Array.from(h, (v) => +(v - min).toFixed(2)),
}))
console.log({ W, H, min, max, range: max - min })
