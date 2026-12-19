import { Mass, Box, Entrance, edgesByLength, centroid, contains, inset, type Building } from '../kit'

export const meta = { height: 16 }

// 본부관: 회색 석재/콘크리트 4~5층, 가운데 한 층 높은 블록 + 옥상 설비 (spec: specs/way-172646936.md)
export default function Bonbugwan({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const [cx, cz] = centroid(fp)
  const core = inset(fp, 9)
  const coreOk = contains(fp, cx, cz) && core.every(([x, z]) => contains(fp, x, z))
  const facade = { style: 'stone' as const, wall: '#cfcbc2', mortar: '#b9b5ab', glass: '#4a6279', frame: '#e8e4da', floorH: 3.5, winW: 3.2, ratio: 0.6, band: 0.5, slab: '#b8b4aa' }
  const roof = b.roofColor ?? '#9a978f'
  return (
    <group>
      <Mass footprint={fp} top={16} facade={facade} roof={roof} parapet={0.8} />
      {coreOk && <Mass footprint={core} bottom={16} top={19.5} facade={facade} roof={roof} parapet={0.5} />}
      {contains(fp, cx + 8, cz) && <Box position={[cx + 8, 16.9, cz]} size={[5, 1.8, 4]} color="#9ea3a8" />}
      <Entrance footprint={fp} edgeIndex={order[0]} width={8} height={4} />
      <Entrance footprint={fp} edgeIndex={order[1]} width={5} height={3.4} />
    </group>
  )
}
