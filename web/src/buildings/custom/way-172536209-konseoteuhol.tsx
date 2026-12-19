import { Mass, Box, Entrance, edgesByLength, centroid, inset, type Building } from '../kit'
export const meta = { height: 12 }
export default function ConcertHall({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      <Mass footprint={fp} top={12} facade={{ style: 'stone', wall: '#b9b4aa', mortar: '#a39e93', glass: '#3f566b', frame: '#a89f90', floorH: 4, winW: 4, ratio: 0.3, band: 0.35 }} roof={b.roofColor ?? '#6f756f'} parapet={0.6} />
      {/* 무대 타워 */}
      <Mass footprint={inset(fp, 5)} bottom={12} top={16} facade={{ style: 'stone', wall: '#aaa59b', mortar: '#948f85', ratio: 0.1, band: 0.1 }} roof="#5f645f" parapet={0.4} />
      <Box position={[cx, 17.2, cz]} size={[3, 1.6, 3]} color="#9b9fa3" />
      <Entrance footprint={fp} edgeIndex={e0} width={8} height={3.6} />
    </group>
  )
}
