import { Mass, Box, Entrance, edgesByLength, centroid, bounds, contains, type Building } from '../kit'
export const meta = { height: 21.6 }
export default function Miraegwan({ b }: { b: Building }) {
  const fp = b.footprint
  const [e0, e1] = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  const bb = bounds(fp)
  const pts: [number, number][] = [[cx, cz], [cx - 18, cz + 6], [cx + 18, cz - 6], [cx - 8, cz - 12], [cx + 8, cz + 12]]
  const ok = pts.filter(([x, z]) => contains(fp, x, z) && x > bb.minX && x < bb.maxX)
  return (
    <group>
      <Mass footprint={fp} top={21.6} facade={{ style: 'strip', wall: '#cfd3d6', glass: '#47627a', frame: '#9aa3a8', slab: '#aab0b4', ratio: 0.7, band: 0.55 }} roof={b.roofColor ?? '#5f6663'} parapet={0.9} />
      {ok.map(([x, z], i) => (
        <group key={i}>
          <Box position={[x, 23.5, z]} size={[6, 2.4, 4]} color="#b9bdbf" />
          <Box position={[x + 4, 23, z - 2]} size={[2.5, 1.4, 2.5]} color="#7d8286" />
        </group>
      ))}
      <Entrance footprint={fp} edgeIndex={e0} width={7} />
      <Entrance footprint={fp} edgeIndex={e1} width={5} at={0.3} />
    </group>
  )
}
