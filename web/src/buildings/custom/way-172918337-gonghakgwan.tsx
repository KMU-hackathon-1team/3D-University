import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, ring, contains, type Building } from '../kit'

export const meta = { height: 28 }

// 공학관: 여러 개의 긴 동이 이어진 복합 건물. 7층 콘크리트 + 붉은 벽돌색 옥상, 옥상 설비
export default function Gonghakgwan({ b }: { b: Building }) {
  const f = b.footprint
  const edges = useMemo(() => edgesByLength(f).slice(0, 6), [f])
  const roofBoxes = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; c: string }[] = []
    const colors = ['#aeb1b5', '#9fa2a6', '#b8b5ad']
    edges.forEach((i, k) => {
      const e = edge(f, i)
      const x = e.mid[0] - e.outward[0] * 5, z = e.mid[1] - e.outward[1] * 5
      if (!contains(ring(f), x, z)) return
      out.push({ p: [x, 28 + 1.2 + 1, z], s: [4 + (k % 3), 2.4, 3 + (k % 2)], c: colors[k % 3] })
    })
    return out
  }, [f, edges])
  return (
    <group>
      <Mass footprint={f} top={28} facade={{ wall: '#d9d4c8', glass: '#4f6275', frame: '#bdb7a8', winW: 3.2, ratio: 0.55, band: 0.5 }} roof="#a8704f" parapet={1.2} />
      <Entrance footprint={f} edgeIndex={edges[0]} width={8} height={4} at={0.4} />
      <Entrance footprint={f} edgeIndex={edges[1]} width={6} height={3.6} at={0.6} />
      {roofBoxes.map((r, i) => <Box key={i} position={r.p} size={r.s} color={r.c} />)}
    </group>
  )
}
