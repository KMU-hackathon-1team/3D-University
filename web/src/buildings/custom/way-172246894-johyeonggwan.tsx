import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, inset, bounds, contains, ring, type Building } from '../kit'

// 조형관: 긴 대각선 콘크리트 매스, 슬레이트 회색 평지붕, 하부 띠창 + 상부 후퇴 층 + 옥상 설비 (spec: specs/way-172246894.md)
export const meta = { height: 21 }

export default function Johyeonggwan({ b }: { b: Building }) {
  const fp = b.footprint
  const roof = b.roofColor ?? '#8a8d90'
  const mid = useMemo(() => inset(fp, 4), [fp])
  const top = useMemo(() => inset(fp, 8), [fp])
  const front = useMemo(() => {
    const n = ring(fp).length
    return edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] < 0 && e.outward[1] > 0 }) ?? edgesByLength(fp)[0]
  }, [fp])
  const units = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = bounds(fp)
    const inn = inset(fp, 10)
    const out: [number, number][] = []
    for (let i = 1; i < 200 && out.length < 6; i++) {
      const x = minX + ((i * 0.618) % 1) * (maxX - minX), z = minZ + ((i * 0.414) % 1) * (maxZ - minZ)
      if (contains(inn, x, z)) out.push([x, z])
    }
    return out
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={14.4} facade={{ style: 'strip', wall: '#b7b4ac', frame: '#9c9a93', glass: '#4f6a80', floorH: 3.6, band: 0.45, slab: '#a19e96' }} roof={roof} parapet={0.6} />
      <Mass footprint={mid} bottom={14.4} top={18} facade={{ style: 'strip', wall: '#aeb1b3', frame: '#8e9396', glass: '#4f6a80', floorH: 3.6, band: 0.5 }} roof={roof} parapet={0.6} />
      <Mass footprint={top} bottom={18} top={21} facade={{ style: 'curtain', frame: '#7f858a', glass: '#5d7b92', floorH: 3 }} roof="#7a7e82" parapet={0.5} />
      {units.map(([x, z], i) => (
        <Box key={i} position={[x, 21.8 + (i % 3) * 0.3, z]} size={[3 + (i % 3) * 1.5, 1.6 + (i % 2) * 0.8, 3 + ((i + 1) % 3) * 1.5]} color={i % 2 ? '#8e9296' : '#b7b4aa'} />
      ))}
      <Entrance footprint={fp} edgeIndex={front} width={10} height={4.2} at={0.55} />
    </group>
  )
}
