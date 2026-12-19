import { Mass, Box, Entrance, edgesByLength, centroid, type Building } from '../kit'

export const meta = { height: 21.6 }

// 플러스빌: 작은 6층 건물, 녹지 옥상
export default function Peulleoseubil({ b }: { b: Building }) {
  const f = b.footprint
  const [cx, cz] = centroid(f)
  return (
    <group>
      <Mass footprint={f} top={21.6} facade={{ wall: '#e2dccd', glass: '#546a80', frame: '#c4bdac', winW: 2.8, ratio: 0.5, band: 0.5, slab: '#c9c2b2' }} roof="#5d6f55" parapet={1} />
      <Entrance footprint={f} edgeIndex={edgesByLength(f)[0]} width={4} height={3.2} />
      <Box position={[cx, 23.4, cz]} size={[4, 2.4, 3.5]} color="#bcb7ab" />
      <Box position={[cx + 3, 23, cz + 3]} size={[2, 1.6, 2]} color="#9fa2a6" />
    </group>
  )
}
