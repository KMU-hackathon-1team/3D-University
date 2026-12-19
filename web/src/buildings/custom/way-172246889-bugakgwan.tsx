import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, ring, type Building, type XZ } from '../kit'

export const meta = { height: 56 }

// 변 중에서 바깥 방향이 (dx,dz)에 가장 가까운 변
const faceEdge = (fp: XZ[], dx: number, dz: number) => {
  let best = 0, s = -9
  for (let i = 0; i < ring(fp).length; i++) {
    const o = edge(fp, i).outward
    const v = o[0] * dx + o[1] * dz
    if (v > s) { s = v; best = i }
  }
  return best
}

// 북악관: 북서쪽 저층부(옥상정원), 남동쪽 약 15층 흰색 고층 슬래브 + 갈색 상층부
export default function Bugakgwan({ b }: { b: Building }) {
  const f = b.footprint
  const { low, tall, mid } = useMemo(() => {
    const p = ring(f)
    const ne: XZ = [81, -90.5], sw: XZ = [67, -69]
    const nearest = (q: XZ) => p.reduce((a, c) => (Math.hypot(c[0] - q[0], c[1] - q[1]) < Math.hypot(a[0] - q[0], a[1] - q[1]) ? c : a))
    const at = (x: number, z: number) => nearest([x, z])
    const p0 = at(61, -104), p1 = at(47, -85), p5 = at(89, -52), p6 = at(93, -49), p8 = at(97, -47), p9 = at(111, -65), p11 = at(108, -69)
    const ne2: XZ = [95, -80], sw2: XZ = [80, -59]
    return {
      low: [p0, p1, sw, ne] as XZ[],
      tall: [ne, sw, p5, p6, p8, p9, p11] as XZ[],
      mid: [ne2, sw2, p5, p6, p8, p9, p11] as XZ[],
    }
  }, [f])
  const fac = { wall: '#f0eee8', glass: '#4f6479', frame: '#d9d5cb', winW: 3, ratio: 0.8, band: 0.5, style: 'strip' as const, slab: '#cfcabd', floorH: 3.6 }
  const lowFace = faceEdge(low, -0.7, 0.7)
  return (
    <group>
      <Mass footprint={low} top={14.4} facade={{ ...fac, wall: '#d6d1c4', style: 'punched', ratio: 0.5 }} roof="#5f7a52" parapet={1} />
      <Mass footprint={tall} top={46.8} facade={fac} roof="#9a968e" parapet={1} />
      <Mass footprint={mid} bottom={46.8} top={54} facade={{ ...fac, wall: '#7d6453', frame: '#6a5446', style: 'punched', ratio: 0.35 }} roof="#8d8a84" parapet={1} />
      <Entrance footprint={low} edgeIndex={lowFace} width={8} height={4} />
      <Entrance footprint={tall} edgeIndex={faceEdge(tall, 0.7, 0.7)} width={6} height={3.6} at={0.35} />
      <Box position={[60, 15.4, -88]} size={[4, 2.4, 3]} color="#aeb1b5" />
      <Box position={[64, 15.4, -92]} size={[3, 2, 3]} color="#9fa2a6" />
      <Box position={[96, 55.5, -62]} size={[5, 3, 4]} color="#b8b5ad" />
      <Box position={[102, 55.2, -66]} size={[3, 2.4, 3]} color="#9fa2a6" />
      <Box position={[91, 55.2, -70]} size={[3, 2.4, 2]} color="#aeb1b5" />
    </group>
  )
}
