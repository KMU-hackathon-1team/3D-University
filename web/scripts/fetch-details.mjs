// 길가 시설물(횡단보도, 버스정류장, 분수, 기념비, 차단기, 출입구 등)을 OSM에서 받아 public/data/details.json으로 저장
// 실행: cd web && node scripts/fetch-details.mjs  (meta.json의 bbox·원점 사용)
import fs from 'node:fs/promises'
import path from 'node:path'

const DATA = path.resolve(import.meta.dirname, '../public/data')
const meta = JSON.parse(await fs.readFile(path.join(DATA, 'meta.json'), 'utf8'))
const { bbox, origin } = meta
const mPerLat = 111320, mPerLon = 111320 * Math.cos((origin.lat * Math.PI) / 180)
const toXZ = (lat, lon) => [+((lon - origin.lon) * mPerLon).toFixed(2), +(-(lat - origin.lat) * mPerLat).toFixed(2)]
const bb = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`
const q = `[out:json][timeout:90];(
node["highway"~"crossing|bus_stop|street_lamp"](${bb});
node["amenity"~"fountain|bench|bicycle_parking|parking_entrance"](${bb});
node["historic"](${bb});way["historic"](${bb});
node["barrier"](${bb});way["barrier"](${bb});
node["entrance"](${bb});
way["man_made"="bridge"](${bb});
way["leisure"~"pitch|track"](${bb});
way["amenity"="parking"](${bb});
);out geom;`

let json
for (let i = 0; i < 6 && !json; i++) {
  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': '3D-University-hackathon/0.1', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) })
    if (r.ok) json = await r.json()
    else console.warn('overpass', r.status)
  } catch (e) { console.warn(e.message) }
  if (!json) await new Promise((s) => setTimeout(s, 4000 * (i + 1)))
}
if (!json) throw new Error('overpass failed')

const points = [], lines = []
for (const e of json.elements) {
  const t = e.tags || {}
  const kind = t.highway || (t.amenity !== 'parking' && t.amenity) || (t.historic && 'monument') || (t.barrier && `barrier:${t.barrier}`) || (t.entrance && 'entrance') || (t.man_made === 'bridge' && 'bridge') || (t.leisure && `${t.leisure}:${t.sport || ''}`) || (t.amenity === 'parking' && 'parking')
  if (!kind) continue
  if (e.type === 'node') points.push({ id: e.id, kind, name: t.name || null, at: toXZ(e.lat, e.lon) })
  else if (e.geometry) lines.push({ id: e.id, kind, name: t.name || null, points: e.geometry.map((p) => toXZ(p.lat, p.lon)) })
}
await fs.writeFile(path.join(DATA, 'details.json'), JSON.stringify({ points, lines }))
const c = {}
for (const p of [...points, ...lines]) c[p.kind] = (c[p.kind] || 0) + 1
console.log(c)
