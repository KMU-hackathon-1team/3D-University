import { Mass, Box, Entrance, edgesByLength, centroid, bounds, contains, inset, type Building, type XZ } from '../kit'

// OSM 외곽선이 실제와 달라서 위성사진에서 직접 딴 외곽선을 씀:
// 서쪽 네모 동(WEST) + 동쪽 긴 동(EAST)을 사이 연결부까지 하나로 이은 모양
const WEST: XZ[] = [[62.5, 128.5], [82.6, 141.5], [63.0, 171.1], [41.7, 159.3]]
const FOOTPRINT: XZ[] = [[62.5, 128.5], [82.6, 141.5], [93.7, 141.5], [155.2, 184.1], [129.2, 217.9], [67.7, 175.3], [63.0, 171.1], [41.7, 159.3]]

export const meta = { height: 21.6, footprint: FOOTPRINT }
export default function Miraegwan({ b }: { b: Building }) {
  const fp = FOOTPRINT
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
      {/* 서쪽 동 옥상 가운데 유리 천창 (위성사진의 어두운 네모) */}
      <Mass footprint={inset(WEST, 7)} bottom={21.6} top={22.8} facade={{ style: 'curtain', glass: '#3f5566', frame: '#8a949c', floorH: 1.2, winW: 2 }} roof="#46596a" parapet={0} />
      <Entrance footprint={fp} edgeIndex={e0} width={7} />
      <Entrance footprint={fp} edgeIndex={e1} width={5} at={0.3} />
    </group>
  )
}
