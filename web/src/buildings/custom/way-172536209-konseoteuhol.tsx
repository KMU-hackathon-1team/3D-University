import { Mass, Box, Entrance, edgesByLength, centroid, inset, type Building } from '../kit'
export const meta = { height: 18 }
export default function ConcertHall({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      <Mass footprint={fp} top={9} facade={{ wall: '#d8cfc2', glass: '#3f566b', frame: '#a89f90', ratio: 0.35, band: 0.45 }} roof="#8f8a80" parapet={0.6} />
      {/* 무대 타워(플라이 타워) */}
      <Mass footprint={inset(fp, 4)} bottom={9} top={18} facade={{ wall: '#c9c0b2', glass: '#55606b', frame: '#c9c0b2', ratio: 0.15, band: 0.2 }} roof="#7d7a73" parapet={0.5} />
      <Box position={[cx, 19.6, cz]} size={[5, 2.2, 5]} color="#9b9fa3" />
      <Entrance footprint={fp} edgeIndex={e0} width={8} height={3.6} />
    </group>
  )
}
