import { Mass, Box, Entrance, edgesByLength, centroid, inset, type Building } from '../kit'
export const meta = { height: 28 }
export default function DormD({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      <Mass footprint={fp} top={3.6} facade={{ wall: '#d9d1c1', glass: '#3f566b', frame: '#bfb7a6', ratio: 0.6 }} roof="#8d8a82" parapet={0} />
      <Mass footprint={inset(fp, 0.8)} bottom={3.6} top={28} facade={{ wall: '#e7dfd0', glass: '#5b7188', frame: '#d6cdbb', floorH: 3.1, winW: 2.4, ratio: 0.4, band: 0.45 }} roof="#8d8a82" parapet={1} />
      <Box position={[cx, 29.9, cz]} size={[4.5, 2.8, 4]} color="#cbc3b3" />
      <Box position={[cx + 6, 29.4, cz - 8]} size={[3, 1.8, 3]} color="#8a8d90" />
      <Entrance footprint={fp} edgeIndex={e0} width={5} height={3.2} />
    </group>
  )
}
