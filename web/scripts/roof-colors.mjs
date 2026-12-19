// 위성사진에서 건물 외곽선 안쪽 평균 색을 뽑아 buildings.json의 roofColor로 저장
// 실행: cd web && node scripts/roof-colors.mjs  (fetch-campus.mjs 다음에)
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const DATA = path.resolve(import.meta.dirname, '../public/data')
const buildings = JSON.parse(await fs.readFile(path.join(DATA, 'buildings.json'), 'utf8'))
const meta = JSON.parse(await fs.readFile(path.join(DATA, 'meta.json'), 'utf8'))
const { data, info } = await sharp(path.join(DATA, 'satellite.jpg')).raw().toBuffer({ resolveWithObject: true })
const px = (x) => (x / meta.sizeX + 0.5) * info.width
const pz = (z) => (z / meta.sizeZ + 0.5) * info.height
const inside = (poly, x, y) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}
const hex = (v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')
for (const b of buildings) {
  const poly = b.footprint.map(([x, z]) => [px(x), pz(z)])
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1])
  const samples = []
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      if (x < 0 || y < 0 || x >= info.width || y >= info.height || !inside(poly, x + 0.5, y + 0.5)) continue
      const i = (y * info.width + x) * info.channels
      samples.push([data[i], data[i + 1], data[i + 2]])
    }
  if (!samples.length) continue
  // 그림자·옥상 설비에 덜 흔들리게 밝기 기준 가운데 60%만 평균
  samples.sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))
  const mid = samples.slice(Math.floor(samples.length * 0.2), Math.ceil(samples.length * 0.8))
  const avg = [0, 1, 2].map((k) => mid.reduce((s, p) => s + p[k], 0) / mid.length)
  b.roofColor = '#' + avg.map(hex).join('')
}
await fs.writeFile(path.join(DATA, 'buildings.json'), JSON.stringify(buildings))
console.log(buildings.filter((b) => b.name).map((b) => `${b.name} ${b.roofColor}`).join('\n'))
