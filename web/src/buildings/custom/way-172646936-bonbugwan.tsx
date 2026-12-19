import { Mass, Box, Entrance, edgesByLength, edge, centroid, contains, inset, type Building } from '../kit'

export const meta = { height: 17.5 }

// 본부관: 5층 석재 외벽 + 중앙부 한 층 올라간 코어 + 옥상 설비
export default function Bonbugwan({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  const hasCore = contains(fp, cx, cz)
  const core = inset(fp, 14)
  const coreOk = hasCore && core.every(([x, z]) => contains(fp, x, z))
  const facade = { wall: '#d9d3c5', glass: '#4a6279', frame: '#bdb6a6', floorH: 3.5, winW: 3.2, ratio: 0.62, band: 0.5 }
  const e0 = edge(fp, order[0])
  return (
    <group>
      <Mass footprint={fp} top={17.5} facade={facade} roof="#8f8c85" parapet={0.9} />
      {coreOk && <Mass footprint={core} bottom={17.5} top={21} facade={{ ...facade, ratio: 0.75 }} roof="#8a877f" parapet={0.6} />}
      {hasCore && (
        <>
          <Box position={[cx, 21 + 1.5, cz]} size={[8, 3, 6]} color="#b9b4a8" />
          <Box position={[cx + 12, 17.5 + 1, cz + 6]} size={[5, 2, 4]} color="#9ea3a8" />
          <Box position={[cx - 12, 17.5 + 1, cz - 5]} size={[5, 2, 4]} color="#9ea3a8" />
        </>
      )}
      <Box position={[e0.mid[0] - e0.outward[0] * 0.1, 17.5 + 1.2, e0.mid[1] - e0.outward[1] * 0.1]} size={[4, 2.4, 4]} rotationY={e0.rotationY} color="#b9b4a8" />
      <Entrance footprint={fp} edgeIndex={order[0]} width={8} height={4} />
      <Entrance footprint={fp} edgeIndex={order[1]} width={6} height={3.4} />
      <Entrance footprint={fp} edgeIndex={order[2]} width={5} height={3.2} />
    </group>
  )
}
