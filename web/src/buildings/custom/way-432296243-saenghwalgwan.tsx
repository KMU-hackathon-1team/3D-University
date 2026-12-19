import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, inset, bounds, contains, ring, type Building } from '../kit'

// 생활관(기숙사): 지그재그 윙, 8층, 작은 개구부의 연한 벽돌색 외벽, 옥상 물탱크/계단실
export const meta = { height: 28 }

export default function Saenghwalgwan({ b }: { b: Building }) {
  const fp = b.footprint
  const upper = useMemo(() => inset(fp, 1.5), [fp])
  const front = useMemo(() => {
    const n = ring(fp).length
    return edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] > 0 && e.outward[1] > 0 }) ?? edgesByLength(fp)[0]
  }, [fp])
  const units = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = bounds(fp)
    const inn = inset(fp, 4)
    const out: [number, number][] = []
    for (let i = 1; i < 200 && out.length < 7; i++) {
      const x = minX + ((i * 0.618) % 1) * (maxX - minX), z = minZ + ((i * 0.414) % 1) * (maxZ - minZ)
      if (contains(inn, x, z)) out.push([x, z])
    }
    return out
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={25.2} facade={{ wall: '#d6cbb8', frame: '#b8ac98', glass: '#566b7e', floorH: 3.6, winW: 3.2, ratio: 0.4, band: 0.42 }} roof="#8f8a80" />
      <Mass footprint={upper} bottom={25.2} top={28} facade={{ wall: '#cbc0ad', winW: 4, ratio: 0.3, band: 0.3 }} roof="#7f7b72" parapet={0.8} />
      {units.map(([x, z], i) => (
        <Box key={i} position={[x, 29.4 + (i % 2) * 0.5, z]} size={[3 + (i % 3), 2.4 + (i % 2), 3 + ((i + 1) % 3)]} color={i % 3 === 0 ? '#7e96a8' : '#b4ada0'} />
      ))}
      <Entrance footprint={fp} edgeIndex={front} width={7} height={3.8} at={0.5} />
    </group>
  )
}
