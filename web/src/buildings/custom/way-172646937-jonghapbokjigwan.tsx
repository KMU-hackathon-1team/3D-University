import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, inset, centroid, ring, type Building } from '../kit'
import * as THREE from 'three'
import { plainMaterial } from '../kit'

// 종합복지관: 5층 빗살형 윙 + 중앙 돔형 강당 + 옥상 설비
export const meta = { height: 21 }

export default function Jonghapbokjigwan({ b }: { b: Building }) {
  const fp = b.footprint
  const upper = useMemo(() => inset(fp, 2.5), [fp])
  const c = useMemo(() => centroid(fp), [fp])
  const front = useMemo(() => {
    const n = ring(fp).length
    return edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] < 0 && e.outward[1] > 0 }) ?? edgesByLength(fp)[0]
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={14.4} facade={{ wall: '#d9d3c5', frame: '#bdb6a6', winW: 3.2, ratio: 0.6, band: 0.5 }} roof="#a39f95" />
      <Mass footprint={upper} bottom={14.4} top={21} facade={{ wall: '#cfc9bb', glass: '#506a82', winW: 3.2, ratio: 0.7, band: 0.5 }} roof="#9b978d" parapet={0.9} />
      <mesh position={[c[0] + 2, 21, c[1] - 4]} scale={[1, 0.45, 1]} material={plainMaterial('#6e7f8f', { roughness: 0.4, metalness: 0.3 })} castShadow>
        <sphereGeometry args={[11, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <Box position={[c[0] - 25, 23, c[1] - 20]} size={[5, 4, 5]} color="#b5b0a4" />
      <Box position={[c[0] + 20, 22.6, c[1] + 18]} size={[4, 3.2, 6]} color="#9aa0a6" />
      <Box position={[c[0] - 5, 22.2, c[1] + 25]} size={[6, 2.4, 3]} color="#9aa0a6" />
      <Entrance footprint={fp} edgeIndex={front} width={9} height={4} at={0.5} />
    </group>
  )
}
void THREE
