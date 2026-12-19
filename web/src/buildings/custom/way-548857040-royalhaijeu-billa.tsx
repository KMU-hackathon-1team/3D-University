import { Mass, SlopedRoof, Box, Entrance, edgesByLength, centroid, type Building } from '../kit'
export const meta = { height: 12.5 }
export default function RoyalHeights({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      <Mass footprint={fp} top={3} facade={{ style: 'brick', wall: '#a8553f', mortar: '#c9b9a6', glass: '#52687c', frame: '#f0e8da', floorH: 3, winW: 3, ratio: 0.4, band: 0.45 }} roof="#a8553f" parapet={0} />
      <Mass footprint={fp} bottom={3} top={12.5} facade={{ style: 'punched', wall: '#e6dccb', glass: '#52687c', frame: '#f4eee2', floorH: 3.1, winW: 3, ratio: 0.45, band: 0.5, slab: '#d2c6b2' }} roof="#9a5a48" parapet={0} />
      <SlopedRoof footprint={fp} base={12.5} rise={2} insetBy={2.5} color={b.roofColor ?? '#9a5a48'} />
      <Box position={[cx, 15, cz]} size={[1, 1.6, 1]} color="#b5ad9f" />
      <Entrance footprint={fp} edgeIndex={e0} width={3} height={2.8} />
    </group>
  )
}
