import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, inset, bounds, contains, ring, type Building } from '../kit'

// 산학협력관: 경사지에 놓인 긴 막대형, 6층 + 옥상정원(녹색) 구간 + 옥상 설비
export const meta = { height: 21 }

export default function Sanhakhyeopryeokgwan({ b }: { b: Building }) {
  const fp = b.footprint
  const upper = useMemo(() => inset(fp, 3), [fp])
  const front = useMemo(() => {
    const n = ring(fp).length
    return edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] > 0 }) ?? edgesByLength(fp)[0]
  }, [fp])
  const units = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = bounds(fp)
    const inn = inset(fp, 5)
    const out: [number, number][] = []
    for (let i = 1; i < 200 && out.length < 6; i++) {
      const x = minX + ((i * 0.618) % 1) * (maxX - minX), z = minZ + ((i * 0.414) % 1) * (maxZ - minZ)
      if (contains(inn, x, z)) out.push([x, z])
    }
    return out
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={14.4} facade={{ wall: '#dcd7cb', frame: '#c2bcae', winW: 3.4, ratio: 0.6, band: 0.5 }} roof="#7d8a6a" />
      <Mass footprint={upper} bottom={14.4} top={21} facade={{ wall: '#d0cbbf', glass: '#4e6680', winW: 3.4, ratio: 0.75, band: 0.55 }} roof="#8a8f86" parapet={0.9} />
      {units.map(([x, z], i) => (
        <Box key={i} position={[x, 22.2 + (i % 2) * 0.4, z]} size={[3 + (i % 3), 2.2 + (i % 2), 3 + ((i + 2) % 3)]} color={i % 2 ? '#9aa0a6' : '#b7b2a6'} />
      ))}
      <Entrance footprint={fp} edgeIndex={front} width={7} height={3.8} at={0.5} />
    </group>
  )
}
