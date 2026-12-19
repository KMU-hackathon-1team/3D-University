// kmu-campus-map 폴더(이 PC에만 있음)의 지형 높이를 우리 격자로 옮겨 public/data/terrain-kmu.json 으로 저장
// 실행: cd web && node scripts/import-kmu-terrain.mjs [kmu-campus-map 폴더]
// 국토지리정보원 자료 기반 높이 (개발 기간에만 GitHub에 둠, 개발 끝나면 기록 지우고 서버에만). 파일이 없으면 앱은 terrain.json(AWS)을 씀
import fs from 'node:fs/promises'
import path from 'node:path'

const SRC = process.argv[2] ?? path.resolve(import.meta.dirname, '../../../kmu-campus-map')
const DATA = path.resolve(import.meta.dirname, '../public/data')
const dir = path.join(SRC, 'assets')
const js = await fs.readFile(path.join(dir, (await fs.readdir(dir)).find((f) => /^index-.*\.js$/.test(f))), 'utf8')

// 객체 리터럴 문자열 → JSON (키에 따옴표, .5 → 0.5)
const lit = (s) => JSON.parse(s.replace(/([{,])([A-Za-z_]\w*):/g, '$1"$2":').replace(/([[:,-])\./g, '$10.'))

const gm = js.match(/\{minX:[-\d.]+,minZ:[-\d.]+,cellSize:[\d.]+,cols:\d+,rows:\d+,heights:\[[-\d.,]+\]\}/)
if (!gm) throw new Error('지형 격자를 못 찾음')
const G = lit(gm[0])
const pads = []
for (const m of js.matchAll(/pad:(\{[^}]*\}|\[\{.*?\}\])/g)) {
  const v = lit(m[1])
  pads.push(...(Array.isArray(v) ? v : [v]))
}
// 건물 자리 평탄화 (원본 앱과 같은 식: 회전 사각형 안은 pad 높이, falloff 거리까지 smoothstep)
for (const p of pads) {
  const [cx, cz] = p.center, [ux, uz] = p.u
  G.heights = G.heights.map((h, s) => {
    const x = G.minX + (s % G.cols) * G.cellSize - cx, z = G.minZ + Math.floor(s / G.cols) * G.cellSize - cz
    const a = Math.max(Math.abs(x * ux + z * uz) - p.halfSize[0], 0), b = Math.max(Math.abs(-x * uz + z * ux) - p.halfSize[1], 0)
    const f = Math.min(Math.hypot(a, b) / p.falloffM, 1)
    return p.height + (h - p.height) * f * f * (3 - 2 * f)
  })
}
const sample = (x, z) => {
  const fi = Math.min(G.cols - 1.001, Math.max(0, (x - G.minX) / G.cellSize)), fj = Math.min(G.rows - 1.001, Math.max(0, (z - G.minZ) / G.cellSize))
  const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, H = G.heights, W = G.cols
  return H[j * W + i] * (1 - u) * (1 - v) + H[j * W + i + 1] * u * (1 - v) + H[(j + 1) * W + i] * (1 - u) * v + H[(j + 1) * W + i + 1] * u * v
}
// 원점은 같고 남북 1도 길이만 다름 (그쪽 110540m, 우리 111320m)
const ZK = 110540 / 111320
const aws = JSON.parse(await fs.readFile(path.join(DATA, 'terrain.json'), 'utf8'))
// 원본과 같은 2m 격자 (AWS 격자 4m를 반으로)
const ours = { ...aws, nx: aws.nx * 2, nz: aws.nz * 2, pad: aws.pad * 2, cellX: aws.cellX / 2, cellZ: aws.cellZ / 2 }
const W = ours.nx + 1 + 2 * ours.pad, H = ours.nz + 1 + 2 * ours.pad
const h = new Float32Array(W * H)
let min = Infinity, max = -Infinity
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const x = (i - ours.pad - ours.nx / 2) * ours.cellX, z = (j - ours.pad - ours.nz / 2) * ours.cellZ
    const v = (h[j * W + i] = sample(x, z * ZK))
    if (i >= ours.pad && i <= ours.pad + ours.nx && j >= ours.pad && j <= ours.pad + ours.nz) { min = Math.min(min, v); max = Math.max(max, v) }
  }
await fs.writeFile(path.join(DATA, 'terrain-kmu.json'), JSON.stringify({
  ...ours, sea: +min.toFixed(3), source: 'kmu-campus-map', scale: 1, // 건물 모델이 이 높이에 맞춰져 있어서 배율 1
  heights: Array.from(h, (v) => +(v - min).toFixed(2)),
}))
console.log({ grid: [G.cols, G.rows, G.cellSize], pads: pads.length, min, max, range: max - min })
