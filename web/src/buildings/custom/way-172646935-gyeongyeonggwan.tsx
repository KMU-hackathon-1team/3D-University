import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, inset, centroid, ring, type Building } from '../kit'

// 경영관: 밝은 크림/흰색 석재 박스형, 흰 지붕, 상층 한 단 후퇴 (spec: specs/way-172646935.md)
export const meta = { height: 20 }

export default function Gyeongyeonggwan({ b }: { b: Building }) {
  const fp = b.footprint
  const roof = b.roofColor ?? '#d6d0c4'
  const upper = useMemo(() => inset(fp, 2.5), [fp])
  const c = useMemo(() => centroid(fp), [fp])
  const front = useMemo(() => {
    const n = ring(fp).length
    return edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] < 0 && e.outward[1] > 0 }) ?? edgesByLength(fp)[0]
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={14.4} facade={{ style: 'stone', wall: '#e6e0d3', mortar: '#d2cbbb', frame: '#cfc8b9', glass: '#566f85', floorH: 3.6, winW: 3, ratio: 0.6, band: 0.5, slab: '#d8d1c2' }} roof={roof} parapet={0.8} />
      <Mass footprint={upper} bottom={14.4} top={20} facade={{ style: 'strip', wall: '#ece7db', frame: '#d8d1c3', glass: '#4e6680', floorH: 3.6, band: 0.5 }} roof={roof} parapet={0.8} />
      <Box position={[c[0] - 5, 21.5, c[1] - 3]} size={[6, 3, 5]} color="#d0cabd" />
      <Box position={[c[0] + 7, 21.2, c[1] + 4]} size={[4, 2.4, 3]} color="#9aa0a6" />
      <Entrance footprint={fp} edgeIndex={front} width={8} height={4} at={0.5} />
    </group>
  )
}
