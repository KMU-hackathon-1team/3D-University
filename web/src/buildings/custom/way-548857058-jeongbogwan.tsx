import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, ring, inset, bounds, type Building, type XZ } from '../kit'

export const meta = { height: 21 }

const faceEdge = (fp: XZ[], dx: number, dz: number) => {
  let best = 0, s = -9
  for (let i = 0; i < ring(fp).length; i++) {
    const o = edge(fp, i).outward
    const v = o[0] * dx + o[1] * dz
    if (v > s) { s = v; best = i }
  }
  return best
}

// 정보관: 6층 회색 석재 외벽, 옥상 동쪽은 녹지
export default function Jeongbogwan({ b }: { b: Building }) {
  const f = b.footprint
  const bb = bounds(f)
  const cx = (bb.minX + bb.maxX) / 2, cz = (bb.minZ + bb.maxZ) / 2
  const upper = useMemo(() => inset(f, 4), [f])
  const w = bb.maxX - bb.minX, d = bb.maxZ - bb.minZ
  return (
    <group>
      <Mass footprint={f} top={18} facade={{ style: 'stone', wall: '#dcd8cf', mortar: '#bdb8ab', glass: '#4e6680', frame: '#c9c3b6', winW: 3, ratio: 0.58, band: 0.5, slab: '#c4bfb2' }} roof={b.roofColor ?? '#a39f95'} parapet={1} />
      <Mass footprint={upper} bottom={18} top={21} facade={{ wall: '#b9b3a6', glass: '#4e6680', ratio: 0.4 }} roof="#8d8a84" parapet={0.8} />
      {/* 동쪽 녹지 옥상 */}
      <Box position={[bb.maxX - w * 0.14 - 1, 19.1, cz + d * 0.03]} size={[w * 0.22, 0.3, d * 0.8]} color="#4f6b5a" />
      <Entrance footprint={f} edgeIndex={faceEdge(f, -1, 0)} width={7} height={3.8} />
      <Entrance footprint={f} edgeIndex={faceEdge(f, 0, 1)} width={4} height={3.2} at={0.3} />
      <Box position={[cx - w * 0.15, 22.5, cz]} size={[6, 3, 5]} color="#bcb7ab" />
      <Box position={[cx - 6, 22.2, cz - 8]} size={[4, 2.4, 3]} color="#aeb1b5" />
      <Box position={[cx - 6, 22.2, cz + 9]} size={[3, 2.4, 3]} color="#9fa2a6" />
    </group>
  )
}
