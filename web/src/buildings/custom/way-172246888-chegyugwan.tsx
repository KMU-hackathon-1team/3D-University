import { Mass, SlopedRoof, Entrance, edgesByLength, inset, type Building } from '../kit'

export const meta = { height: 17 }

// 체육관: 흰 콘크리트 기단 + 파란 팔각 피라미드 지붕 (spec: specs/way-172246888.md)
export default function Chegyugwan({ b }: { b: Building }) {
  const fp = b.footprint
  const order = edgesByLength(fp)
  const facade = { style: 'strip' as const, wall: '#e8e6e0', glass: '#5a7087', frame: '#cfcbc2', floorH: 4.5, winW: 4, band: 0.3 }
  return (
    <group>
      <Mass footprint={fp} top={9} facade={facade} roof="#2f6fd0" parapet={0} />
      <SlopedRoof footprint={inset(fp, 1.2)} base={9} rise={8} insetBy={13} color="#2f6fd0" />
      <Entrance footprint={fp} edgeIndex={order[0]} width={7} height={4.5} />
      <Entrance footprint={fp} edgeIndex={order[1]} width={5} height={3.4} />
    </group>
  )
}
