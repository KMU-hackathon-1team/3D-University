import { useMemo } from 'react'
import { RigidBody, TrimeshCollider } from '@react-three/rapier'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { terrain } from '../terrain'
import { Z_FIX } from './models'

/**
 * GLB 건물. 모델은 원본 지형(해발 높이) 좌표로 만들어져 있음:
 * - 원본 지형(terrain-kmu.json)을 쓰면 해발 → 우리 높이(bbox 최저점 0)로만 옮겨서 제자리에 그대로
 * - AWS 지형이면 모델의 가장 낮은 점을 외곽선 아래 가장 낮은 땅(ground)에 맞춤
 */
export function ModelBuilding({ files, ground, offsetY = 0, collide = false }: { files: string[]; ground: number; offsetY?: number; collide?: boolean }) {
  const gltfs = useGLTF(files.map((f) => import.meta.env.BASE_URL + 'models/' + f))
  const { group, offset, col } = useMemo(() => {
    const group = new THREE.Group()
    // 복제: StrictMode가 useMemo를 두 번 돌려도 원본 장면을 한 그룹에서 빼앗아 가지 않게
    for (const g of gltfs) group.add(g.scene.clone(true))
    group.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = true; m.receiveShadow = true
      // 주목(yew) 원뿔 몸통은 정점 색이 거의 검정(0.09)이라 수피 텍스처와 곱해져 새까맣게 보임: 상록수 초록으로
      if (/^yew\d*-wood/.test(m.name)) m.material = YEW
      // 재질이 없는 부품은 glTF 기본값(금속 1)이라 새까맣게 보임: 금속성 끄기
      const mat = m.material as THREE.MeshStandardMaterial
      if (mat.isMeshStandardMaterial && !mat.map && mat.metalness >= 0.99) { mat.metalness = 0; mat.roughness = 0.85 }
      // 모델 벽은 한쪽 면만 있어서 건물 안(속이 빈 모델)에 들어가면 벽이 사라지고 창틀만 떠 보임: 양면으로
      if (mat.isMaterial) mat.side = THREE.DoubleSide
    })
    return { group, offset: placement([group], ground, offsetY), col: collide ? trimeshOf(group, true) : null }
  }, [gltfs, ground, offsetY, collide])
  return (
    <group position={offset}>
      <primitive object={group} />
      {col && col.idx.length > 0 && <RigidBody type="fixed" colliders={false}><TrimeshCollider args={[col.v, col.idx]} /></RigidBody>}
    </group>
  )
}

/** 모델을 놓을 위치 (모델 좌표 → 장면 좌표 이동량) */
function placement(roots: THREE.Object3D[], ground: number, offsetY = 0) {
  const box = new THREE.Box3()
  for (const r of roots) { r.updateMatrixWorld(true); box.union(boundsOf(r)) }
  const t = terrain()
  const y = t.source === 'kmu-campus-map' ? offsetY - (t.sea ?? 0) : ground - box.min.y - 0.3
  return new THREE.Vector3(0, y, box.getCenter(new THREE.Vector3()).z * Z_FIX)
}

// 땅 맞춤에서 뺄 부품: 나무·울타리·난간·가로등 (윗면이 땅이 아님)
const NOT_GROUND = /leaves|wood|hedge|twig|tree|rail|fence|vine|brush|ginkgo|rock|lamp/
/** 부지 파일 없이 본체 GLB에 같이 든 부지 면: 땅 맞춤·가장자리 경사로에 부지로 넣음 (본부관 앞 단이 법학관·북악관 쪽 땅과 이어지게) */
const BODY_SITE: Record<string, RegExp> = { 'modular-building.glb': /^(site-stone|ground)$/ }
/**
 * 건물 모델이 놓일 자리의 부지(마당·도로·계단 GLB) 윗면 삼각형들 (장면 좌표). 건물 본체(첫 파일)·-core·인스턴싱 부품은 뺌 (body면 본체만, all이면 다).
 * 원본 장면은 옮기지 않고 행렬만 읽음
 */
export function siteTriangles(scenes: THREE.Object3D[], files: string[], ground: number, offsetY?: number, part: 'site' | 'body' | 'all' = 'site') {
  const out: number[] = [], p = new THREE.Vector3(), im = new THREE.Matrix4(), w = new THREE.Matrix4()
  const off = placement(scenes, ground, offsetY)
  scenes.forEach((s, k) => {
    const isBody = k === 0 || files[k].includes('-core'), inBody = BODY_SITE[files[k]]
    if (part !== 'all' && isBody !== (part === 'body') && !inBody) return // body: 건물 본체만, site: 부지만
    s.traverse((o) => {
      const m = o as THREE.InstancedMesh
      if (part !== 'all' && isBody && (part === 'site') !== !!inBody?.test(o.name)) return
      // 인스턴싱 부품(계단 디딤돌 등)은 all일 때만: 부지 맞춤에 넣으면 벤치 같은 작은 부품 위까지 땅이 올라옴
      if (!m.isMesh || (m.isInstancedMesh && part !== 'all') || NOT_GROUND.test(m.name)) return
      const pos = m.geometry.getAttribute('position'), ix = m.geometry.getIndex(), n = ix ? ix.count : pos.count
      for (let c = 0; c < (m.isInstancedMesh ? m.count : 1); c++) {
        if (m.isInstancedMesh) { m.getMatrixAt(c, im); w.multiplyMatrices(m.matrixWorld, im) } else w.copy(m.matrixWorld)
        for (let i = 0; i < n; i++) { p.fromBufferAttribute(pos, ix ? ix.getX(i) : i).applyMatrix4(w).add(off); out.push(p.x, p.y, p.z) }
      }
    })
  })
  return out
}

const YEW = new THREE.MeshStandardMaterial({ color: '#2f5b34', roughness: 0.9 })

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

/** 충돌용 삼각형. instances=false면 일반 메시만 (일반 메시가 없으면 인스턴스까지). 건물 모델은 벽·창 대부분이 인스턴싱이라 true로 불러야 벽이 막히고 이름표 가림 광선에도 걸림 */
function trimeshOf(root: THREE.Object3D, instances = false): { v: Float32Array; idx: Uint32Array } {
  const v: number[] = [], idx: number[] = [], p = new THREE.Vector3(), im = new THREE.Matrix4(), w = new THREE.Matrix4()
  root.traverse((o) => {
    const m = o as THREE.InstancedMesh
    if (!m.isMesh || (m.isInstancedMesh && !instances)) return
    const pos = m.geometry.getAttribute('position'), ix = m.geometry.getIndex()
    for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) {
      if (m.isInstancedMesh) { m.getMatrixAt(k, im); w.multiplyMatrices(m.matrixWorld, im) } else w.copy(m.matrixWorld)
      const base = v.length / 3
      for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(w); v.push(p.x, p.y, p.z) }
      if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i))
      else for (let i = 0; i < pos.count; i++) idx.push(base + i)
    }
  })
  if (!idx.length && !instances) return trimeshOf(root, true)
  return { v: new Float32Array(v), idx: new Uint32Array(idx) }
}
