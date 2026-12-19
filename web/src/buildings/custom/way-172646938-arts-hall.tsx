import { Mass, Box, Entrance, edge, edgesByLength, centroid, type Building } from '../kit'

export const meta = { height: 21.6 }

export default function ArtsHall({ b }: { b: Building }) {
  const e = edgesByLength(b.footprint)
  const long = edge(b.footprint, e[0])
  const [cx, cz] = centroid(b.footprint)
  const rot = long.along
  const roof = b.roofColor ?? '#8d8983'
  return (
    <group>
      <Mass footprint={b.footprint} top={18} facade={{ style: 'stone', wall: '#d8cfc0', mortar: '#bdb3a1', frame: '#9d9383', glass: '#4d6275', slab: '#b9ae9c', winW: 4, ratio: 0.5, band: 0.5 }} roof={roof} />
      <Box position={[cx, 20, cz]} size={[14, 4, 34]} rotationY={rot} color="#c4baa8" />
      <Box position={[cx, 23.4, cz]} size={[10, 2.8, 22]} rotationY={rot} color="#b4ab9a" />
      <Box position={[cx + 12, 19.4, cz + 10]} size={[6, 2.8, 5]} rotationY={rot} color="#9c9c9e" />
      <Box position={[cx - 12, 19.4, cz - 10]} size={[6, 2.8, 5]} rotationY={rot} color="#9c9c9e" />
      <Box position={[cx + 8, 19.2, cz - 14]} size={[3, 2.4, 3]} rotationY={rot} color="#aaaaac" />
      <Box position={[cx - 8, 19.2, cz + 14]} size={[3, 2.4, 3]} rotationY={rot} color="#aaaaac" />
      <Entrance footprint={b.footprint} edgeIndex={e[0]} width={9} height={4.2} at={0.5} />
      <Entrance footprint={b.footprint} edgeIndex={e[1]} width={5} height={3.2} />
    </group>
  )
}
