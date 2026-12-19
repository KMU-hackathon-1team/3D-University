import { Mass, SlopedRoof, Box, Entrance, edgesByLength, centroid, type Building } from '../kit'
export const meta = { height: 10.5 }
export default function RoyalHeights({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      <Mass footprint={fp} top={9.6} facade={{ wall: '#d8c7b0', glass: '#52687c', frame: '#f0e8da', winW: 3, ratio: 0.45, band: 0.45 }} roof="#7a4b3a" parapet={0} />
      <SlopedRoof footprint={fp} base={9.6} rise={2} insetBy={3.5} color="#7a4b3a" />
      <Box position={[cx, 11.8, cz]} size={[1, 1.6, 1]} color="#b5ad9f" />
      <Entrance footprint={fp} edgeIndex={e0} width={3} height={2.8} />
    </group>
  )
}
