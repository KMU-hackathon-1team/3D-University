import { Mass, Box, Entrance, edgesByLength, type Building, type XZ } from '../kit'

export const meta = { height: 21.6 }

const R = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
const TOWER = R(349, 232, 363, 281) // 서쪽 윙 상층 (6층)
const LOBBY = R(367, 214, 395, 229) // 동쪽 윙 유리 아트리움

export default function VaccineCenter({ b }: { b: Building }) {
  const e = edgesByLength(b.footprint)
  const roof = b.roofColor ?? '#8c9094'
  return (
    <group>
      <Mass footprint={b.footprint} top={18} facade={{ style: 'curtain', glass: '#3d6a62', frame: '#9aa4a6', floorH: 3.6, winW: 3 }} roof={roof} />
      <Mass footprint={TOWER} bottom={18} top={21.6} facade={{ style: 'curtain', glass: '#3d6a62', frame: '#9aa4a6' }} roof={roof} />
      <Mass footprint={LOBBY} bottom={18} top={20.6} facade={{ style: 'curtain', glass: '#6f8fa6', frame: '#b0b8bc', floorH: 2.6 }} roof="#7c8084" parapet={0.4} />
      <Box position={[356, 23.4, 270]} size={[6, 3, 5]} color="#bdc2c5" />
      <Box position={[356, 23, 244]} size={[7, 2.4, 5]} color="#9c9ea0" />
      <Box position={[356, 23, 258]} size={[4, 2.4, 4]} color="#a8aaac" />
      <Box position={[400, 19.4, 222]} size={[6, 2.8, 5]} color="#9c9ea0" />
      <Box position={[385, 19.4, 218]} size={[4, 2.4, 4]} color="#a8aaac" />
      <Box position={[360, 19.4, 224]} size={[3, 2.4, 3]} color="#a8aaac" />
      <Entrance footprint={b.footprint} edgeIndex={e[0]} width={7} height={3.6} />
      <Entrance footprint={b.footprint} edgeIndex={e[1]} width={5} height={3.2} />
    </group>
  )
}
