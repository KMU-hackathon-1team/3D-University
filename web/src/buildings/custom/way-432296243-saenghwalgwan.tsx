import { useMemo } from 'react'
import { Mass, SlopedRoof, Entrance, edge, edgesByLength, inset, ring, type Building } from '../kit'

// 생활관(기숙사): 지그재그 윙, 연한 베이지 벽돌 + 작은 창, 짙은 회색 경사 지붕 (spec: specs/way-432296243.md)
export const meta = { height: 21.6 }

export default function Saenghwalgwan({ b }: { b: Building }) {
  const fp = b.footprint
  const roofTop = useMemo(() => inset(fp, 0.3), [fp])
  const front = useMemo(() => {
    const n = ring(fp).length
    return edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] > 0 && e.outward[1] > 0 }) ?? edgesByLength(fp)[0]
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={21.6} facade={{ style: 'brick', wall: '#d9ccb4', mortar: '#c3b69e', frame: '#f2efe8', glass: '#566b7e', floorH: 3.6, winW: 3.2, ratio: 0.42, band: 0.42, slab: '#cbbfa8' }} roof="#5a5e5b" parapet={0} />
      <SlopedRoof footprint={roofTop} base={21.6} rise={2.4} insetBy={2} color="#5d615e" />
      <Entrance footprint={fp} edgeIndex={front} width={7} height={3.8} at={0.5} />
    </group>
  )
}
