import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, ring, inset, centroid, type Building } from '../kit'

export const meta = { height: 25.2 }

// 국제관: 6층 본동 + 한 단 들어간 7층 옥상 층, 짙은 옥상 설비
export default function Gukjegwan({ b }: { b: Building }) {
  const f = b.footprint
  const upper = useMemo(() => inset(f, 6), [f])
  const [cx, cz] = centroid(f)
  const long = edgesByLength(f)
  // 가장 긴 두 변 중 남서쪽(+z) 쪽을 정면으로
  const front = [long[0], long[1]].sort((i, j) => edge(f, j).outward[1] - edge(f, i).outward[1])[0]
  const n = ring(f).length
  return (
    <group>
      <Mass footprint={f} top={21.6} facade={{ wall: '#e0dbcf', glass: '#4a6278', frame: '#c6c0b2', winW: 3, ratio: 0.6, band: 0.55 }} roof="#7d7a74" parapet={1} />
      <Mass footprint={upper} bottom={21.6} top={25.2} facade={{ wall: '#c9c3b5', glass: '#4a6278', ratio: 0.45 }} roof="#8d8a84" parapet={0.8} />
      <Entrance footprint={f} edgeIndex={front} width={8} height={4} />
      <Entrance footprint={f} edgeIndex={(front + 2) % n} width={5} height={3.4} />
      <Box position={[cx, 27, cz]} size={[5, 2.4, 4]} color="#bcb7ab" />
      <Box position={[cx + 8, 26.6, cz + 5]} size={[3, 1.6, 3]} color="#9fa2a6" />
      <Box position={[cx - 8, 26.6, cz - 5]} size={[3, 1.6, 3]} color="#aeb1b5" />
    </group>
  )
}
