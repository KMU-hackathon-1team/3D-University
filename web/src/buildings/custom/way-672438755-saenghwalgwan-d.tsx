import { Mass, Box, Entrance, edgesByLength, centroid, type Building } from '../kit'
export const meta = { height: 28 }
export default function DormD({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      <Mass footprint={fp} top={28} facade={{ style: 'punched', wall: '#ebe7dc', glass: '#5b7188', frame: '#d6cdbb', floorH: 3.1, winW: 2.4, ratio: 0.4, band: 0.45, slab: '#d4cfc2' }} roof={b.roofColor ?? '#9b9b98'} parapet={1} />
      <Box position={[cx, 29.4, cz]} size={[4.5, 2.4, 3]} color="#cbc3b3" />
      <Box position={[cx, 29, cz - 8]} size={[3, 1.6, 3]} color="#8a8d90" />
      <Entrance footprint={fp} edgeIndex={e0} width={5} height={3.2} />
    </group>
  )
}
