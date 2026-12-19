import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { terrain } from '../terrain'
import { Z_FIX } from './models'

/**
 * GLB 건물. 모델은 원본 지형(해발 높이) 좌표로 만들어져 있음:
 * - 원본 지형(terrain-kmu.json)을 쓰면 해발 → 우리 높이(bbox 최저점 0)로만 옮겨서 제자리에 그대로
 * - AWS 지형이면 모델의 가장 낮은 점을 외곽선 아래 가장 낮은 땅(ground)에 맞춤
 */
export function ModelBuilding({ files, ground, offsetY = 0 }: { files: string[]; ground: number; offsetY?: number }) {
  const gltfs = useGLTF(files.map((f) => import.meta.env.BASE_URL + 'models/' + f))
  const { group, offset } = useMemo(() => {
    const group = new THREE.Group()
    // 복제: StrictMode가 useMemo를 두 번 돌려도 원본 장면을 한 그룹에서 빼앗아 가지 않게
    for (const g of gltfs) group.add(g.scene.clone(true))
    group.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true } })
    group.updateMatrixWorld(true)
    const box = boundsOf(group)
    const c = box.getCenter(new THREE.Vector3())
    const t = terrain()
    const y = t.source === 'kmu-campus-map' ? offsetY - (t.sea ?? 0) : ground - box.min.y - 0.3
    return { group, offset: new THREE.Vector3(0, y, c.z * Z_FIX) }
  }, [gltfs, ground, offsetY])
  return <primitive object={group} position={offset} />
}

/** 인스턴싱(창문 등 반복 부품) 위치까지 포함한 실제 범위 */
function boundsOf(root: THREE.Object3D) {
  const box = new THREE.Box3(), b = new THREE.Box3()
  root.traverse((o) => {
    const m = o as THREE.InstancedMesh
    if (m.isInstancedMesh) { m.computeBoundingBox(); b.copy(m.boundingBox!).applyMatrix4(m.matrixWorld); box.union(b) }
    else if ((o as THREE.Mesh).isMesh) { const g = (o as THREE.Mesh).geometry; g.computeBoundingBox(); b.copy(g.boundingBox!).applyMatrix4(o.matrixWorld); box.union(b) }
  })
  return box
}
