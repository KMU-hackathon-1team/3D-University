import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, inset, centroid, ring, type Building } from '../kit'

// 경영관: 7층 박스형, 밝은 석재 + 띠창, 상부 층 한 단 후퇴, 옥상 설비
export const meta = { height: 24 }

export default function Gyeongyeonggwan({ b }: { b: Building }) {
  const fp = b.footprint
  const upper = useMemo(() => inset(fp, 3), [fp])
  const c = useMemo(() => centroid(fp), [fp])
  const front = useMemo(() => {
    const n = ring(fp).length
    return edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] < 0 && e.outward[1] > 0 }) ?? edgesByLength(fp)[0]
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={18} facade={{ wall: '#e4ddd0', frame: '#cfc7b8', winW: 3, ratio: 0.55, band: 0.5 }} roof="#a8a398" />
      <Mass footprint={upper} bottom={18} top={24} facade={{ wall: '#d8d1c3', glass: '#4e6680', winW: 3, ratio: 0.8, band: 0.55 }} roof="#9d988d" parapet={0.9} />
      <Box position={[c[0] - 8, 26, c[1] - 4]} size={[7, 4, 6]} color="#bdb7aa" />
      <Box position={[c[0] + 9, 25.4, c[1] + 5]} size={[5, 2.8, 4]} color="#9aa0a6" />
      <Box position={[c[0] + 2, 25.2, c[1] - 12]} size={[4, 2.4, 3]} color="#9aa0a6" />
      <Entrance footprint={fp} edgeIndex={front} width={8} height={4} at={0.5} />
    </group>
  )
}
