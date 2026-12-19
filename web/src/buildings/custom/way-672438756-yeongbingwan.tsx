import { Mass, SlopedRoof, Box, Entrance, edgesByLength, centroid, type Building } from '../kit'

export const meta = { height: 10 }

// 영빈관: 2층 벽돌톤 건물 + 모임지붕 + 굴뚝
export default function Yeongbingwan({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  return (
    <group>
      <Mass footprint={fp} top={7} facade={{ wall: '#c9b9a3', glass: '#44586b', frame: '#efe8da', floorH: 3.5, winW: 2.8, ratio: 0.45, band: 0.5 }} roof="#7a4b3a" parapet={0} />
      <SlopedRoof footprint={fp} base={7} rise={3} insetBy={5.5} color="#6e4a3c" />
      <Box position={[cx + 3, 10.6, cz]} size={[1, 2.2, 1]} color="#8a6a58" />
      <Entrance footprint={fp} edgeIndex={order[0]} width={4} height={3} color="#a9a396" />
    </group>
  )
}
