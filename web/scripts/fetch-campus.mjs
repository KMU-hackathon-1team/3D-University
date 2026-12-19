// 국민대 캠퍼스 데이터 수집: OSM 건물/길, Esri 위성사진 → public/data/ (지형은 평면)
// 실행: cd web && node scripts/fetch-campus.mjs
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const OUT = path.resolve(import.meta.dirname, '../public/data')
const OVERPASS = 'https://overpass-api.de/api/interpreter'
const UA = { 'User-Agent': '3D-University-hackathon/0.1' }
const MARGIN_M = 80
const FALLBACK = { south: 37.606, west: 126.9895, north: 37.615, east: 127.0015 }

// OSM에 높이가 없는 건물의 추정 높이(m). 층수 × 3.5m 기준 대략값이라 정확하지 않음
const ESTIMATES = {
  체육관: 18, 법학관: 28, 성곡도서관: 24, 조형관: 24, 콘서트홀: 18, 과학관: 24, 경영관: 24, 예술관: 21,
  평생교육실기관: 14, 공학관: 28, 생활관: 28, '생활관 D': 28, 플러스빌: 21, 산학협력관: 21, 정보관: 21,
  '정몽구 백신혁신센터': 21, '글로벌 센터': 21, 영빈관: 7, '로얄하이츠 빌라': 10.5,
}

// 여러 way로 나뉜 relation 외곽을 끝점끼리 이어서 닫힌 링으로 만듦
function joinRings(parts) {
  const same = (a, b) => a.lat === b.lat && a.lon === b.lon
  const left = parts.map((p) => p.slice())
  const rings = []
  while (left.length) {
    let ring = left.shift()
    let grown = true
    while (!same(ring[0], ring.at(-1)) && grown) {
      grown = false
      for (let i = 0; i < left.length; i++) {
        const p = left[i]
        if (same(ring.at(-1), p[0])) ring = ring.concat(p.slice(1))
        else if (same(ring.at(-1), p.at(-1))) ring = ring.concat(p.slice(0, -1).reverse())
        else continue
        left.splice(i, 1); grown = true; break
      }
    }
    rings.push(ring)
  }
  return rings
}

async function overpass(q) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(OVERPASS, { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) })
    if (r.ok) return r.json()
    console.warn('overpass', r.status, 'retry', i + 1)
    await new Promise((s) => setTimeout(s, 3000 * (i + 1)))
  }
  throw new Error('overpass failed')
}

async function getBBox() {
  try {
    const j = await overpass(`[out:json][timeout:60];(way["amenity"="university"]["name"="국민대학교"];relation["amenity"="university"]["name"="국민대학교"];);out bb;`)
    const b = j.elements.find((e) => e.bounds)?.bounds
    if (b) {
      const dLat = MARGIN_M / 111320
      const dLon = MARGIN_M / (111320 * Math.cos((b.minlat * Math.PI) / 180))
      return { south: b.minlat - dLat, west: b.minlon - dLon, north: b.maxlat + dLat, east: b.maxlon + dLon, source: 'osm' }
    }
  } catch (e) { console.warn('bbox lookup failed:', e.message) }
  return { ...FALLBACK, source: 'fallback' }
}

// Web Mercator tile math
const lon2x = (lon, z) => ((lon + 180) / 360) * 2 ** z
const lat2y = (lat, z) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z }

async function fetchBuf(url) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers: UA })
    if (r.ok) return Buffer.from(await r.arrayBuffer())
    await new Promise((s) => setTimeout(s, 1000))
  }
  throw new Error('tile failed ' + url)
}

// 타일을 이어붙여 bbox 정확히 잘라낸 raw RGB(A) 이미지
async function mosaic(bbox, z, urlFn, channels) {
  const fx0 = lon2x(bbox.west, z), fx1 = lon2x(bbox.east, z)
  const fy0 = lat2y(bbox.north, z), fy1 = lat2y(bbox.south, z)
  const tx0 = Math.floor(fx0), tx1 = Math.floor(fx1), ty0 = Math.floor(fy0), ty1 = Math.floor(fy1)
  const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256
  const composites = []
  const jobs = []
  for (let tx = tx0; tx <= tx1; tx++) for (let ty = ty0; ty <= ty1; ty++) jobs.push([tx, ty])
  for (let i = 0; i < jobs.length; i += 8) {
    await Promise.all(jobs.slice(i, i + 8).map(async ([tx, ty]) => {
      const buf = await fetchBuf(urlFn(z, tx, ty))
      composites.push({ input: await sharp(buf).ensureAlpha().raw().toBuffer(), raw: { width: 256, height: 256, channels: 4 }, left: (tx - tx0) * 256, top: (ty - ty0) * 256 })
    }))
  }
  const left = Math.round((fx0 - tx0) * 256), top = Math.round((fy0 - ty0) * 256)
  const width = Math.round((fx1 - tx0) * 256) - left, height = Math.round((fy1 - ty0) * 256) - top
  let img = sharp({ create: { width: W, height: H, channels: 4, background: '#000' } }).composite(composites)
  img = sharp(await img.png().toBuffer()).extract({ left, top, width, height })
  if (channels === 3) img = img.removeAlpha()
  return img
}

async function main() {
  await fs.mkdir(OUT, { recursive: true })
  // 기존 meta.json이 있으면 같은 bbox를 써서 위성사진과 좌표가 어긋나지 않게
  const prev = await fs.readFile(path.join(OUT, 'meta.json'), 'utf8').then(JSON.parse).catch(() => null)
  const bbox = prev?.bbox ?? (await getBBox())
  const lat0 = (bbox.south + bbox.north) / 2, lon0 = (bbox.west + bbox.east) / 2
  const mPerLat = 111320, mPerLon = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const toXZ = (lat, lon) => [+((lon - lon0) * mPerLon).toFixed(2), +(-(lat - lat0) * mPerLat).toFixed(2)]
  const sizeX = (bbox.east - bbox.west) * mPerLon, sizeZ = (bbox.north - bbox.south) * mPerLat
  console.log('bbox', bbox, `size ${sizeX.toFixed(0)}x${sizeZ.toFixed(0)} m`)

  // 건물 + 길
  const bb = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`
  const osm = await overpass(`[out:json][timeout:120];(way["building"](${bb});relation["building"](${bb});way["highway"](${bb});way["natural"~"wood|scrub"](${bb});relation["natural"="wood"](${bb});way["landuse"~"forest|grass"](${bb});relation["landuse"="forest"](${bb});way["leisure"~"park|pitch|garden"](${bb}););out geom;`)
  const buildings = [], paths = [], greens = []
  const heightOf = (t) => {
    const h = parseFloat(t.height); if (h > 0) return [h, 'osm']
    const l = parseFloat(t['building:levels']); if (l > 0) return [l * 3.5, 'osm-levels']
    if (ESTIMATES[t.name]) return [ESTIMATES[t.name], 'estimate']
    return [10, 'default']
  }
  const outerRings = (e) => (e.type === 'relation' ? (e.members || []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry) : [e.geometry])
  for (const e of osm.elements) {
    const t = e.tags || {}
    if (t.building) {
      // relation: outer 조각들을 이어 붙인 링 중 가장 큰 것 사용 (shortcut: 안쪽 구멍은 무시)
      let geom = e.geometry
      if (e.type === 'relation') geom = joinRings((e.members || []).filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry)).sort((a, b) => b.length - a.length)[0]
      if (!geom || geom.length < 4) continue
      const [h, heightSource] = heightOf(t)
      buildings.push({ id: `${e.type}/${e.id}`, name: t.name || t['name:ko'] || null, height: +h.toFixed(1), heightSource, footprint: geom.map((p) => toXZ(p.lat, p.lon)) })
    } else if (t.natural || t.landuse || t.leisure) {
      const kind = t.leisure || t.natural || t.landuse
      // shortcut: 여러 way로 나뉜 relation 외곽은 조각별로 그대로 둠 (닫힌 링만 사용)
      for (const g of outerRings(e)) if (g && g.length >= 4 && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon) greens.push({ id: `${e.type}/${e.id}`, kind, polygon: g.map((p) => toXZ(p.lat, p.lon)) })
    } else if (t.highway && e.geometry) {
      paths.push({ id: e.id, kind: t.highway, name: t.name || null, points: e.geometry.map((p) => toXZ(p.lat, p.lon)) })
    }
  }
  await fs.writeFile(path.join(OUT, 'buildings.json'), JSON.stringify(buildings))
  await fs.writeFile(path.join(OUT, 'paths.json'), JSON.stringify(paths))
  await fs.writeFile(path.join(OUT, 'greens.json'), JSON.stringify(greens))
  console.log('buildings', buildings.length, 'named', buildings.filter((b) => b.name).length, 'paths', paths.length, 'greens', greens.length)

  await fs.writeFile(path.join(OUT, 'meta.json'), JSON.stringify({ bbox, origin: { lat: lat0, lon: lon0 }, sizeX, sizeZ, fetchedAt: new Date().toISOString() }, null, 2))

  // 위성사진 (z18). 이미 있으면 건너뜀 (다시 받으려면 satellite.jpg 삭제)
  if (await fs.stat(path.join(OUT, 'satellite.jpg')).catch(() => null)) return console.log('satellite.jpg 있음, 건너뜀')
  let sat = await mosaic(bbox, 18, (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, 3)
  const satMeta = await sharp(await sat.png().toBuffer()).metadata()
  if (Math.max(satMeta.width, satMeta.height) > 4096) sat = sharp(await sat.png().toBuffer()).resize(4096, 4096, { fit: 'inside' })
  await sat.jpeg({ quality: 82 }).toFile(path.join(OUT, 'satellite.jpg'))

  console.log('done →', OUT)
}

main().catch((e) => { console.error(e); process.exit(1) })
