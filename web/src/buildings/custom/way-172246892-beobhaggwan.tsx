import { Mass, Box, Entrance, edgesByLength, centroid, inset, type Building } from '../kit'
export const meta = { height: 25 }
export default function Beobhaggwan({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0, e1] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      <Mass footprint={fp} top={25} facade={{ style: 'stone', wall: '#d6d2c8', mortar: '#bdb8ac', glass: '#4a6075', frame: '#bdb6a6', floorH: 3.6, winW: 3.2, ratio: 0.5, band: 0.5, slab: '#c2bdb0' }} roof={b.roofColor ?? '#8f9193'} parapet={0.8} />
      {/* 중앙 유리 아트리움 천창 */}
      <Mass footprint={inset(fp, 6)} bottom={25} top={26.6} facade={{ style: 'curtain', glass: '#8fb8b4', frame: '#d8dedd', floorH: 1.6, winW: 2 }} roof="#a9cfcb" parapet={0} />
      <Box position={[cx - 6, 26.4, cz + 6]} size={[4, 2.4, 3]} color="#9b9fa3" />
      <Box position={[cx + 8, 26, cz - 8]} size={[3, 1.6, 3]} color="#7d8286" />
      <Entrance footprint={fp} edgeIndex={e0} width={8} />
      <Entrance footprint={fp} edgeIndex={e1} width={6} at={0.25} />
    </group>
  )
}
