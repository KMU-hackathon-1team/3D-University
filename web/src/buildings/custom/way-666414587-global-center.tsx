import { Mass, Box, Entrance, edgesByLength, centroid, inset, contains, type Building } from '../kit'

export const meta = { height: 21 }

// 글로벌 센터: 6층 유리 비율 높은 외벽 + 저층 기단 + 옥상 설비
export default function GlobalCenter({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  const top = inset(fp, 3)
  const topOk = top.every(([x, z]) => contains(fp, x, z))
  const facade = { wall: '#c8ccd0', glass: '#3f6a8a', frame: '#a9aeb3', floorH: 3.5, winW: 2.4, ratio: 0.82, band: 0.62 }
  return (
    <group>
      <Mass footprint={fp} top={17.5} facade={facade} roof="#8a8d90" parapet={0.8} />
      {topOk && <Mass footprint={top} bottom={17.5} top={21} facade={facade} roof="#85888b" parapet={0.6} />}
      <Box position={[cx - 6, 21 + 1.2, cz]} size={[6, 2.4, 5]} color="#b3b7bb" />
      <Box position={[cx + 6, 21 + 0.8, cz + 2]} size={[4, 1.6, 3]} color="#9aa0a5" />
      <Box position={[cx + 12, 21 + 0.8, cz - 3]} size={[3, 1.6, 3]} color="#9aa0a5" />
      <Entrance footprint={fp} edgeIndex={order[0]} width={7} height={4} color="#6f7a85" />
      <Entrance footprint={fp} edgeIndex={order[1]} width={4} height={3.2} color="#6f7a85" />
    </group>
  )
}
