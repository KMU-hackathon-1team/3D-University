import { useMemo } from 'react'
import { Mass, Box, Entrance, edge, edgesByLength, inset, centroid, contains, ring, plainMaterial, type Building } from '../kit'

// 종합복지관: 빗살형 윙(흰 세라믹 프릿 유리) + 베이지 석재 척추부 + 중앙 회색 돔 강당 (spec: specs/way-172646937.md)
export const meta = { height: 21 }

export default function Jonghapbokjigwan({ b }: { b: Building }) {
  const fp = b.footprint
  const roof = b.roofColor ?? '#b3aca0'
  const upper = useMemo(() => inset(fp, 2.5), [fp])
  const front = useMemo(() => {
    const n = ring(fp).length
    return edgesByLength(fp).filter((i) => i < n).find((i) => { const e = edge(fp, i); return e.outward[0] < 0 && e.outward[1] > 0 }) ?? edgesByLength(fp)[0]
  }, [fp])
  // 돔: 가장 긴 변(척추부) 따라 42% 지점에서 안쪽으로 8m, 밖이면 무게중심
  const dome = useMemo<[number, number]>(() => {
    const e = edge(fp, edgesByLength(fp)[0])
    const p: [number, number] = [e.a[0] + (e.b[0] - e.a[0]) * 0.42 - e.outward[0] * 8, e.a[1] + (e.b[1] - e.a[1]) * 0.42 - e.outward[1] * 8]
    return contains(fp, p[0], p[1]) ? p : centroid(fp)
  }, [fp])
  return (
    <group>
      <Mass footprint={fp} top={14.4} facade={{ style: 'stone', wall: '#d8d0bf', mortar: '#c4bba8', frame: '#e8e8e6', glass: '#6f879b', floorH: 3.6, winW: 3.2, ratio: 0.65, band: 0.55, slab: '#cfc7b6' }} roof={roof} parapet={0.8} />
      <Mass footprint={upper} bottom={14.4} top={21} facade={{ style: 'punched', wall: '#e4ded0', frame: '#f0f0ee', glass: '#5d768c', floorH: 3.6, winW: 3.2, ratio: 0.7, band: 0.55 }} roof={roof} parapet={0.9} />
      <mesh position={[dome[0], 21, dome[1]]} scale={[1, 0.5, 1]} material={plainMaterial('#6f7d88', { roughness: 0.4, metalness: 0.3 })} castShadow>
        <sphereGeometry args={[10, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <Box position={[dome[0] - 20, 22.3, dome[1] - 8]} size={[4, 2.6, 4]} color="#a9a59a" />
      <Box position={[dome[0] + 22, 22.1, dome[1] + 6]} size={[4, 2.2, 5]} color="#9aa0a6" />
      <Entrance footprint={fp} edgeIndex={front} width={9} height={4} at={0.5} />
    </group>
  )
}
