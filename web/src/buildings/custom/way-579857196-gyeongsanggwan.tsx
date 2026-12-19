import { Mass, Box, Entrance, edgesByLength, centroid, contains, type Building } from '../kit'

export const meta = { height: 14 }

// 경상관: 밝은 콘크리트 4층 띠창 + 갈색 설비실 (spec: specs/way-579857196.md)
export default function Gyeongsanggwan({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  const facade = { style: 'strip' as const, wall: '#e6e2d8', glass: '#4c6479', frame: '#bfb8a8', floorH: 3.5, winW: 3.5, band: 0.5 }
  return (
    <group>
      <Mass footprint={fp} top={14} facade={facade} roof={b.roofColor ?? '#c9c6bd'} parapet={0.7} />
      {contains(fp, cx, cz) && <Box position={[cx, 15.2, cz]} size={[5, 2.4, 4]} color="#8a6a50" />}
      <Entrance footprint={fp} edgeIndex={order[0]} width={6} height={3.6} />
      <Entrance footprint={fp} edgeIndex={order[1]} width={4} height={3.2} />
    </group>
  )
}
