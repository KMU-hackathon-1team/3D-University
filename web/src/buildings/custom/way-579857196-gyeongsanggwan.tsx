import { Mass, Box, Entrance, edgesByLength, centroid, inset, contains, type Building } from '../kit'

export const meta = { height: 24 }

// 경상관: 6층 강의동, 상층 일부 셋백 + 옥상 계단실/설비
export default function Gyeongsanggwan({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  const top = inset(fp, 5)
  const topOk = top.every(([x, z]) => contains(fp, x, z))
  const facade = { wall: '#dcd5c6', glass: '#4c6479', frame: '#bfb8a8', floorH: 3.5, winW: 3, ratio: 0.58, band: 0.5 }
  return (
    <group>
      <Mass footprint={fp} top={21} facade={facade} roof="#948f86" parapet={0.9} />
      {topOk && <Mass footprint={top} bottom={21} top={24} facade={{ ...facade, ratio: 0.7 }} roof="#8c887f" parapet={0.5} />}
      <Box position={[cx - 8, 21 + 1.4, cz + 3]} size={[5, 2.8, 4]} color="#c2bcae" />
      <Box position={[cx + 8, 21 + 0.9, cz - 3]} size={[4, 1.8, 3]} color="#9ea3a8" />
      <Box position={[cx + 14, 21 + 0.9, cz + 5]} size={[3, 1.8, 3]} color="#9ea3a8" />
      <Entrance footprint={fp} edgeIndex={order[0]} width={6} height={3.6} />
      <Entrance footprint={fp} edgeIndex={order[1]} width={4} height={3.2} />
    </group>
  )
}
