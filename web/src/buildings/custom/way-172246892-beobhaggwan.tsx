import { Mass, Box, Entrance, edgesByLength, centroid, inset, type Building } from '../kit'
export const meta = { height: 28 }
export default function Beobhaggwan({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0, e1] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      {/* 저층 기단 */}
      <Mass footprint={fp} top={10.8} facade={{ wall: '#d9d3c6', glass: '#4a6075', frame: '#bdb6a6', ratio: 0.5 }} roof="#a29d93" parapet={0.5} />
      {/* 본동: 한 칸 들어간 고층부 */}
      <Mass footprint={inset(fp, 1.5)} bottom={10.8} top={28} facade={{ wall: '#e3ded2', glass: '#4e6680', frame: '#c9c3b6', winW: 3, ratio: 0.55, band: 0.5 }} roof="#9a968e" />
      <Box position={[cx, 29.8, cz]} size={[7, 3.6, 6]} color="#c7c2b6" />
      <Box position={[cx + 10, 29.2, cz + 8]} size={[4, 2.4, 4]} color="#8a8d90" />
      <Entrance footprint={fp} edgeIndex={e0} width={8} />
      <Entrance footprint={fp} edgeIndex={e1} width={6} at={0.25} />
    </group>
  )
}
