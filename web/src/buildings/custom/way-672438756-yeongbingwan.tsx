import { Mass, Box, Entrance, edgesByLength, edge, type Building } from '../kit'

export const meta = { height: 8 }

// 영빈관: 연한 스투코 2층 + 흰 처마가 있는 회색 평지붕 (spec: specs/way-672438756.md)
export default function Yeongbingwan({ b }: { b: Building }) {
  const fp = b.footprint
  const e = edge(fp, edgesByLength(fp)[0])
  return (
    <group>
      <Mass footprint={fp} top={8} facade={{ wall: '#d8d2c4', glass: '#44586b', frame: '#f2eee4', floorH: 4, winW: 3, ratio: 0.5, band: 0.5, slab: '#f2eee4' }} roof={b.roofColor ?? '#b9b8b2'} parapet={0.5} />
      <Box position={[e.mid[0] + e.outward[0] * 0.4, 8.2, e.mid[1] + e.outward[1] * 0.4]} size={[e.length, 0.4, 1.2]} rotationY={e.rotationY} color="#f2f0ea" />
      <Entrance footprint={fp} edgeIndex={edgesByLength(fp)[0]} width={4} height={3} color="#a9a396" />
    </group>
  )
}
