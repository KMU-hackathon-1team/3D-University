import { Mass, Box, Entrance, edgesByLength, centroid, inset, contains, type Building } from '../kit'

export const meta = { height: 11 }

// 글로벌 센터: 석재 3층, 옥상은 정원 테라스 (spec: specs/way-666414587.md)
export default function GlobalCenter({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  const garden = inset(fp, 2.5)
  const gOk = garden.every(([x, z]) => contains(fp, x, z))
  const facade = { style: 'stone' as const, wall: '#bdb8ac', mortar: '#a39e92', glass: '#3f6a8a', frame: '#d6d1c5', floorH: 3.6, winW: 3, ratio: 0.55, band: 0.55 }
  return (
    <group>
      <Mass footprint={fp} top={11} facade={facade} roof="#b7b2a6" parapet={1} />
      {gOk && <Mass footprint={garden} bottom={11} top={11.25} facade={{ wall: '#6f8a4e' }} roof="#6f8a4e" parapet={0} />}
      <Box position={[cx, 11.9, cz]} size={[4, 1.6, 3]} color="#8a7a66" />
      <Entrance footprint={fp} edgeIndex={order[0]} width={7} height={4} color="#6f7a85" />
    </group>
  )
}
