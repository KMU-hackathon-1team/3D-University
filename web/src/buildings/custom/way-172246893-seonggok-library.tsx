import { Mass, Box, Entrance, edgesByLength, type Building, type XZ } from '../kit'

export const meta = { height: 25.2 }

const R = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
const UPPER = R(-232, -146, -178, -128) // 7층 고층부 (중앙)
const GLASS = R(-228, -131, -196, -127) // 남쪽 유리 로비 띠

export default function SeonggokLibrary({ b }: { b: Building }) {
  const e = edgesByLength(b.footprint)
  const roof = b.roofColor ?? '#8f8b84'
  return (
    <group>
      <Mass footprint={b.footprint} top={21.6} facade={{ style: 'stone', wall: '#cfc9bc', mortar: '#b5ae9f', frame: '#9a9486', glass: '#3f566b', slab: '#a9a396', winW: 3.2, ratio: 0.6, band: 0.5 }} roof={roof} />
      <Mass footprint={UPPER} bottom={21.6} top={25.2} facade={{ style: 'stone', wall: '#c6c0b2', mortar: '#b0a999', ratio: 0.7 }} roof={roof} />
      <Mass footprint={GLASS} top={5.2} facade={{ style: 'curtain', glass: '#5f8299', frame: '#7b848a', floorH: 5.2, winW: 4 }} roof="#7c8084" parapet={0.4} />
      <Box position={[-205, 27, -137]} size={[8, 3.6, 6]} color="#bfb8aa" />
      <Box position={[-222, 26.6, -135]} size={[5, 2.8, 4]} color="#b4ad9f" />
      <Box position={[-188, 26.6, -140]} size={[5, 2.8, 4]} color="#b4ad9f" />
      <Box position={[-212, 26.4, -142]} size={[3, 2.4, 3]} color="#9a9a9c" />
      <Box position={[-196, 26.4, -132]} size={[3, 2.4, 3]} color="#9a9a9c" />
      <Box position={[-180, 22.6, -150]} size={[6, 2, 4]} color="#9a9a9c" />
      <Box position={[-235, 22.6, -140]} size={[5, 2, 4]} color="#9a9a9c" />
      <Entrance footprint={b.footprint} edgeIndex={e[0]} width={8} height={4} at={0.5} />
      <Entrance footprint={b.footprint} edgeIndex={e[1]} width={4} height={3.2} at={0.5} />
    </group>
  )
}
