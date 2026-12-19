import { Mass, Box, Entrance, edge, edgesByLength, centroid, type Building } from '../kit'

export const meta = { height: 14.4 }

export default function LifelongHall({ b }: { b: Building }) {
  const e = edgesByLength(b.footprint)
  const rot = edge(b.footprint, e[0]).along
  const [cx, cz] = centroid(b.footprint)
  const roof = b.roofColor ?? '#8f8a82'
  return (
    <group>
      <Mass footprint={b.footprint} top={14.4} facade={{ style: 'brick', wall: '#c9b79c', mortar: '#a89a82', frame: '#e3dccd', glass: '#516a80', winW: 3, ratio: 0.55, band: 0.5 }} roof={roof} />
      <Box position={[cx, 15.8, cz]} size={[10, 2.8, 8]} rotationY={rot} color="#c4baa8" />
      <Box position={[cx + 5, 15.4, cz + 7]} size={[4, 2, 3]} rotationY={rot} color="#9c9c9e" />
      <Box position={[cx - 6, 15.4, cz - 6]} size={[4, 2, 3]} rotationY={rot} color="#9c9c9e" />
      <Entrance footprint={b.footprint} edgeIndex={e[0]} width={5} height={3.4} />
    </group>
  )
}
