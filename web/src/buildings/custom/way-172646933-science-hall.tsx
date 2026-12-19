import { Mass, Box, Entrance, edgesByLength, type Building, type XZ } from '../kit'

export const meta = { height: 25.2 }

const R = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
const UPPER = R(262, -22, 305, -4) // 7층 실험동 (서쪽 윙)

export default function ScienceHall({ b }: { b: Building }) {
  const e = edgesByLength(b.footprint)
  const roof = b.roofColor ?? '#8e8a84'
  return (
    <group>
      <Mass footprint={b.footprint} top={21.6} facade={{ wall: '#d6d1c6', frame: '#b3ad9f', glass: '#4a6479', slab: '#bdb7aa', winW: 3, ratio: 0.55, band: 0.5 }} roof={roof} />
      <Mass footprint={UPPER} bottom={21.6} top={25.2} facade={{ wall: '#cbc5b8', slab: '#b3ad9f', ratio: 0.5 }} roof={roof} />
      <Box position={[290, 27, -12]} size={[12, 3.6, 8]} color="#bdb6a8" />
      <Box position={[270, 26.4, -16]} size={[6, 2.4, 4]} color="#9c9c9e" />
      <Box position={[300, 26.4, -16]} size={[6, 2.4, 4]} color="#9c9c9e" />
      <Box position={[275, 26.4, -8]} size={[3, 2.4, 3]} color="#aaaaac" />
      <Box position={[283, 26.4, -8]} size={[3, 2.4, 3]} color="#aaaaac" />
      <Box position={[318, 23, 0]} size={[6, 2.8, 5]} color="#9c9c9e" />
      <Box position={[318, 23, 14]} size={[6, 2.8, 5]} color="#9c9c9e" />
      <Box position={[300, 23, 12]} size={[8, 2.4, 6]} color="#a8a8aa" />
      <Box position={[270, 23, -26]} size={[6, 2.4, 3]} color="#a8a8aa" />
      <Entrance footprint={b.footprint} edgeIndex={e[0]} width={7} height={3.6} />
      <Entrance footprint={b.footprint} edgeIndex={e[1]} width={5} height={3.2} />
    </group>
  )
}
