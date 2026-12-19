import { Mass, SlopedRoof, Box, Entrance, edgesByLength, centroid, inset, type Building } from '../kit'

export const meta = { height: 18 }

// 체육관: 낮은 콘크리트 기단 + 안쪽으로 올라간 대형 지붕(아치형 근사) + 환기 설비
export default function Chegyugwan({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  const hall = inset(fp, 2.5)
  const facade = { wall: '#cfcac0', glass: '#5a7087', frame: '#b5afa2', floorH: 4.5, winW: 4.5, ratio: 0.7, band: 0.28 }
  return (
    <group>
      <Mass footprint={fp} top={11} facade={facade} roof="#8c8d8f" parapet={0} />
      <SlopedRoof footprint={hall} base={11} rise={5} insetBy={9} color="#8d98a3" />
      <Box position={[cx, 16 + 0.8, cz]} size={[18, 1.6, 4]} color="#7a838c" />
      <Box position={[cx, 16 + 1.8, cz]} size={[16, 0.4, 2]} color="#cfd6dc" />
      <Box position={[cx - 9, 16 + 0.9, cz + 8]} size={[3, 1.8, 3]} color="#9ea3a8" />
      <Box position={[cx + 9, 16 + 0.9, cz - 8]} size={[3, 1.8, 3]} color="#9ea3a8" />
      <Entrance footprint={fp} edgeIndex={order[0]} width={8} height={4.5} />
      <Entrance footprint={fp} edgeIndex={order[1]} width={5} height={3.4} />
    </group>
  )
}
