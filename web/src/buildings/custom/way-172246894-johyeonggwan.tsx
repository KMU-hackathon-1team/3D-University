import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, inset, bounds, contains, ring, type Building } from '../kit'

// 조형관: 긴 대각선 매스, 하부 5층 콘크리트 + 상부 유리 띠 + 옥상 설비
export const meta = { height: 24 }

export default function Johyeonggwan({ b }: { b: Building }) {
  const fp = b.footprint
  const upper = useMemo(() => inset(fp, 6), [fp])
  const front = useMemo(() => {
    // 남서쪽(광장/도로) 방향의 가장 긴 변
    const n = ring(fp).length
    const c = edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] < 0 && e.outward[1] > 0 }) ?? edgesByLength(fp)[0]
    return c
  }, [fp])
  const units = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = bounds(fp)
    const inn = inset(fp, 9)
    const out: [number, number][] = []
    for (let i = 1; i < 200 && out.length < 8; i++) {
      const x = minX + ((i * 0.618) % 1) * (maxX - minX), z = minZ + ((i * 0.414) % 1) * (maxZ - minZ)
      if (contains(inn, x, z)) out.push([x, z])
    }
    return out
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={18} facade={{ wall: '#b9b6ae', frame: '#9d9a92', winW: 4, ratio: 0.7, band: 0.4 }} roof="#8d8a84" />
      <Mass footprint={upper} bottom={18} top={24} facade={{ wall: '#a8aeb4', glass: '#5d7b92', frame: '#8f959a', winW: 3, ratio: 0.85, band: 0.6 }} roof="#7f8286" parapet={0.8} />
      {units.map(([x, z], i) => (
        <Box key={i} position={[x, 24.8 + (i % 3) * 0.4, z]} size={[3 + (i % 3) * 2, 1.6 + (i % 3) * 0.8, 3 + ((i + 1) % 3) * 2]} color={i % 2 ? '#8e9296' : '#b7b4aa'} />
      ))}
      <Entrance footprint={fp} edgeIndex={front} width={10} height={4.2} at={0.55} />
    </group>
  )
}
