// 콘서트홀 앞(운동장 쪽 길이 북쪽으로 꺾이는 모서리) 작은 건물: 1층이 뚫린 필로티이고 그 아래로
// 운동장 쪽 아랫길 → 콘서트홀 쪽 윗길을 잇는 계단이 지나감 (OSM: steps 573175928 + corridor 969687862 + steps 969687861)
import * as THREE from 'three'
import { Mass, Box, capGeometry, type Building, type XZ } from '../kit'
import { buildingBase, heightAt } from '../../terrain'
import { stairBoxes } from '../../scene/Streets'
import { mergeSimple, plainMaterial } from '../kit'
import { RigidBody, TrimeshCollider } from '@react-three/rapier'
import { useMemo } from 'react'

const STAIR: XZ[] = [[80, 94], [82, 91], [89, 82], [90.5, 81.5]]
const UPPER = 7 // 필로티 위 2개 층

// 계단 윗끝 땅보다 3m 높은 곳부터 건물 몸통 (계단 위를 사람이 지나갈 수 있게)
function clearance(fp: XZ[]) {
  return heightAt(...STAIR[STAIR.length - 1]) - buildingBase(fp) + 3
}

export const meta = {
  // 충돌: 몸통만 (필로티 층은 비움). 높이는 Buildings.tsx가 잡은 바닥(buildingBase) 기준
  collider: (b: Building) => { const c = clearance(b.footprint); return { bottom: c, height: c + UPPER } },
  ownsPaths: [573175928, 969687862, 969687861], // 이 계단·통로는 여기서 그림
}

export default function ConcertHallPilotis({ b }: { b: Building }) {
  const fp = b.footprint
  const base = buildingBase(fp)
  const clear = clearance(fp)
  const ceiling = useMemo(() => capGeometry(fp, clear), [fp, clear])
  const stair = useMemo(() => {
    const parts = stairBoxes(STAIR).geos.map((g) => g.translate(0, -base, 0).toNonIndexed())
    const geo = mergeSimple(parts)
    const v = geo.getAttribute('position').array as Float32Array
    return { geo, v, idx: new Uint32Array(v.length / 3).map((_, i) => i) }
  }, [base])
  // 기둥: 외곽선 꼭짓점마다 (아래 땅까지)
  const cols = fp.map(([x, z]) => ({ x, z, g: heightAt(x, z) - base }))
  return (
    <group>
      {cols.map((c, i) => (
        <Box key={i} position={[c.x, (c.g - 0.5 + clear) / 2, c.z]} size={[0.6, clear - c.g + 0.5, 0.6]} /* 땅(c.g, 바닥 기준 음수일 수 있음)부터 천장까지 */ color="#d9d4ca" />
      ))}
      <Mass footprint={fp} bottom={clear} top={clear + UPPER} facade={{ style: 'punched', wall: '#e2ddd2', glass: '#55708a', frame: '#f0efec' }} roof={b.roofColor ?? '#8d8a80'} parapet={0.8} />
      {/* 필로티 천장 (아래에서 올려다볼 때 보이게 양면) */}
      <mesh geometry={ceiling} material={plainMaterial('#cfc9bd', { side: THREE.DoubleSide })} />
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={[stair.v, stair.idx]} />
        <mesh geometry={stair.geo} material={plainMaterial('#b9b2a5')} castShadow receiveShadow />
      </RigidBody>
    </group>
  )
}
