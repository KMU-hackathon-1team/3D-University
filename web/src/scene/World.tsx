// 바닥(위성사진), 나무, 해(그림자), 건물 이름표. 길은 Streets.tsx
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { RigidBody, TrimeshCollider, useRapier } from '@react-three/rapier'
import { drape, gridX, gridZ, heightAt, buildingBase, terrain } from '../terrain'
import { SCENE_MODE } from '../sceneMode'
import * as THREE from 'three'
import { capGeometry, centroid, contains, inset, mergeSimple, type Building, type XZ } from '../buildings/kit'
import { focus } from './Player'
import { touch } from '../input'

export const BASE = import.meta.env.BASE_URL + 'data/'
export type Meta = { sizeX: number; sizeZ: number }
export type PathData = { id: number; kind: string; points: XZ[] }
export type Green = { id: string; kind: string; polygon: XZ[] }

/** 지형: terrain.json 격자로 만든 땅. bbox 안쪽 칸은 위성사진, 바깥 여유 칸은 초록 */
export function Ground({ meta, field }: { meta: Meta; field?: XZ[] }) {
  const tex = useLoader(THREE.TextureLoader, BASE + 'satellite.jpg')
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  // 바깥 땅: 잔디 텍스처 (Poly Haven CC0), 6m마다 반복
  const grass = useLoader(THREE.TextureLoader, import.meta.env.BASE_URL + 'textures/leafy_grass_diff_1k.jpg')
  grass.colorSpace = THREE.SRGBColorSpace
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping
  grass.repeat.set(meta.sizeX / 6, meta.sizeZ / 6)
  const { geo, v, idx } = useMemo(() => {
    const t = terrain()
    const W = t.nx + 1 + 2 * t.pad, H = t.nz + 1 + 2 * t.pad
    const pos = new Float32Array(W * H * 3), uv = new Float32Array(W * H * 2)
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const k = j * W + i, x = gridX(i), z = gridZ(j)
        pos.set([x, t.heights[k], z], k * 3)
        uv.set([x / meta.sizeX + 0.5, 0.5 - z / meta.sizeZ], k * 2)
      }
    const inner: number[] = [], outer: number[] = [], photo: number[] = []
    // 운동장 칸: 칸 중심이 운동장 외곽선 안이거나 4m 안쪽이면 위성 사진 (격자 계단이 운동장 둘레 밖에 생기게)
    const nearField = (x: number, z: number) => !!field && (contains(field, x, z) || field.some(([ax, az], k) => {
      const [bx, bz] = field[(k + 1) % field.length], dx = bx - ax, dz = bz - az
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(x - ax - u * dx, z - az - u * dz) < 4
    }))
    for (let j = 0; j < H - 1; j++)
      for (let i = 0; i < W - 1; i++) {
        const a = j * W + i, b = a + 1, c = a + W, d = c + 1
        const inside = i >= t.pad && i < t.pad + t.nx && j >= t.pad && j < t.pad + t.nz
        ;(!inside ? outer : nearField((gridX(i) + gridX(i + 1)) / 2, (gridZ(j) + gridZ(j + 1)) / 2) ? photo : inner).push(a, c, b, b, c, d)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    const all = [...inner, ...outer, ...photo]
    g.setIndex(all)
    g.addGroup(0, inner.length, 0)
    g.addGroup(inner.length, outer.length, 1)
    g.addGroup(inner.length + outer.length, photo.length, 2)
    g.computeVertexNormals()
    return { geo: g, v: pos, idx: new Uint32Array(all) }
  }, [meta, field])
  return (
    <RigidBody type="fixed" colliders={false}>
      <TrimeshCollider args={[v, idx]} />
      <mesh geometry={geo} receiveShadow>
        {/* 전부 잔디 (모델 부지 색과 이어지게). legacy 모드만 캠퍼스 안을 위성 사진으로 */}
        <meshStandardMaterial attach="material-0" map={SCENE_MODE === 'legacy' ? tex : grass} roughness={1} />
        <meshStandardMaterial attach="material-1" map={grass} roughness={1} />
        {/* 운동장만 위성 사진 (트랙·라인이 보이게) */}
        <meshStandardMaterial attach="material-2" map={tex} roughness={1} />
      </mesh>
    </RigidBody>
  )
}

/** 농구장: 평평하게 다진 코트 외곽선에 위성 사진을 얹은 판 (땅 격자 2m 계단 없이 외곽선 그대로) */
export function Courts({ meta, courts }: { meta: Meta; courts: XZ[][] }) {
  const tex = useLoader(THREE.TextureLoader, BASE + 'satellite.jpg')
  tex.colorSpace = THREE.SRGBColorSpace
  const geo = useMemo(() => {
    const g = mergeSimple(courts.map((c) => capGeometry(c, 0.05).toNonIndexed()))
    const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2)
    for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / meta.sizeX + 0.5, 0.5 - p.getZ(i) / meta.sizeZ], i * 2)
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    return drape(g)
  }, [meta, courts])
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial map={tex} roughness={0.9} /></mesh>
}

const WALK = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway', 'living_street'])
const ROAD_W: Record<string, number> = { trunk: 14, primary: 12, secondary: 10, tertiary: 8, residential: 6, unclassified: 6, service: 4.5 }

// 한 번만 올려 둠: onUpdate로 translate하면 다시 그릴 때마다 쌓여서 잎이 줄기에서 떠올랐음
const CROWN = new THREE.ConeGeometry(2.6, 7, 7).translate(0, 5.5, 0)
const TRUNK = new THREE.CylinderGeometry(0.25, 0.35, 2.5, 5).translate(0, 1.25, 0)

/** 숲(wood)·공원 영역에 나무를 흩뿌림. 건물·찻길 위는 피함 */
export function Trees({ greens, buildings, paths, meta }: { greens: Green[]; buildings: Building[]; paths: PathData[]; meta: Meta }) {
  const matrices = useMemo(() => {
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const roads = paths.filter((p) => ROAD_W[p.kind] || WALK.has(p.kind))
    const nearRoad = (x: number, z: number) =>
      roads.some((p) => {
        const w = (ROAD_W[p.kind] ?? 2.4) / 2 + 1.5
        for (let i = 0; i < p.points.length - 1; i++) {
          const [ax, az] = p.points[i], [bx, bz] = p.points[i + 1]
          const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L))
          if (Math.hypot(x - ax - t * dx, z - az - t * dz) < w) return true
        }
        return false
      })
    const out: THREE.Matrix4[] = []
    const hx = meta.sizeX / 2, hz = meta.sizeZ / 2
    for (const g of greens) {
      if (g.kind === 'pitch') continue
      const step = g.kind === 'wood' || g.kind === 'scrub' ? 9 : 16
      const xs = g.polygon.map((p) => p[0]), zs = g.polygon.map((p) => p[1])
      for (let x = Math.max(-hx, Math.min(...xs)); x < Math.min(hx, Math.max(...xs)); x += step)
        for (let z = Math.max(-hz, Math.min(...zs)); z < Math.min(hz, Math.max(...zs)); z += step) {
          const px = x + (rnd() - 0.5) * step * 0.9, pz = z + (rnd() - 0.5) * step * 0.9
          if (!contains(g.polygon, px, pz)) continue
          if (buildings.some((b) => contains(b.footprint, px, pz))) continue
          if (nearRoad(px, pz)) continue
          const s = 0.7 + rnd() * 0.7
          out.push(new THREE.Matrix4().compose(new THREE.Vector3(px, heightAt(px, pz) - 0.3, pz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28), new THREE.Vector3(s, s * (0.8 + rnd() * 0.5), s)))
          if (out.length > 6000) return out // shortcut: 개수 상한, 성능 문제면 낮추기
        }
    }
    return out
  }, [greens, buildings, paths, meta])

  const crown = useRef<THREE.InstancedMesh>(null)
  const trunk = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    for (const mesh of [crown.current, trunk.current]) {
      if (!mesh) continue
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [matrices])
  return (
    <>
      <instancedMesh ref={crown} args={[CROWN, undefined, matrices.length]} castShadow>
        <meshStandardMaterial color="#3d5e32" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={trunk} args={[TRUNK, undefined, matrices.length]}>
        <meshStandardMaterial color="#5a4330" roughness={1} />
      </instancedMesh>
    </>
  )
}

/** 해: 그림자 범위를 플레이어(또는 자유 카메라) 주변으로 따라다니게 해서 해상도 유지 */
export function Sun() {
  const light = useRef<THREE.DirectionalLight>(null)
  const offset = new THREE.Vector3(120, 200, 80)
  useFrame(() => {
    const l = light.current
    if (!l) return
    l.position.set(focus.x, focus.y, focus.z).add(offset)
    l.target.position.set(focus.x, focus.y, focus.z)
    l.target.updateMatrixWorld()
  })
  return (
    <>
      <hemisphereLight args={['#dbe8f5', '#6b6650', 0.9]} />
      <directionalLight
        ref={light}
        intensity={2}
        castShadow
        shadow-mapSize={touch ? [1024, 1024] : [2048, 2048]}
        shadow-camera-left={-150}
        shadow-camera-right={150}
        shadow-camera-top={150}
        shadow-camera-bottom={-150}
        shadow-camera-far={600}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
      />
    </>
  )
}

const LABEL_RANGE = 250
const _v = new THREE.Vector3(), _d = new THREE.Vector3()

/**
 * 건물 이름표: 이름표 자리(지붕 바로 위)가 다른 건물·모델·지형에 가리지 않을 때만 표시.
 * 지붕 높이는 OSM 높이가 아니라 실제 충돌체(GLB 모델 포함)를 위에서 내려다본 광선으로 잼 (모델은 늦게 실려서 충돌체 수가 바뀌면 다시 잼).
 * 가림 여부는 카메라 → 이름표 자리 광선으로 프레임마다 몇 개씩 돌아가며 검사.
 * 광선이 그 건물 자기 자신(외곽선 4m 안)에 먼저 닿는 건 가린 것으로 치지 않음 (가까이서 올려다볼 때)
 */
export function Labels({ buildings }: { buildings: Building[] }) {
  const { camera } = useThree()
  const { world, rapier } = useRapier()
  const named = useMemo(
    () => buildings.filter((b) => b.name).map((b) => {
      const [cx, cz] = centroid(b.footprint)
      // GLB 모델은 OSM 외곽선보다 조금 클 수 있어 4m 넓힌 외곽선을 '자기 자신'으로 봄
      return {
        id: b.id, name: b.name!, seen: false,
        pos: new THREE.Vector3(cx, buildingBase(b.footprint) + b.height + 6, cz),
        probes: [[cx, cz] as XZ, ...inset(b.footprint, 3)],
        self: inset(b.footprint, -4),
      }
    }),
    [buildings],
  )
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const groups = useRef<(THREE.Group | null)[]>([])
  const colliders = useRef(-1)
  const turn = useRef(0)
  const frustum = useMemo(() => new THREE.Frustum(), [])
  const m = useMemo(() => new THREE.Matrix4(), [])
  useFrame(() => {
    const eye = camera.position
    if (world.colliders.len() !== colliders.current) {
      colliders.current = world.colliders.len()
      named.forEach((l, i) => {
        let top = -Infinity
        for (const [x, z] of l.probes) {
          const hit = world.castRay(new rapier.Ray({ x, y: 1000, z }, { x: 0, y: -1, z: 0 }), 2000, true, rapier.QueryFilterFlags.EXCLUDE_KINEMATIC)
          if (hit) top = Math.max(top, 1000 - hit.timeOfImpact)
        }
        if (top > -Infinity) l.pos.y = top + 4
        groups.current[i]?.position.copy(l.pos)
      })
    }
    const visible = (l: (typeof named)[number]) => {
      _d.copy(l.pos).sub(eye)
      const dist = _d.length()
      _d.divideScalar(dist)
      const hit = world.castRay(new rapier.Ray(eye, _d), dist, true, rapier.QueryFilterFlags.EXCLUDE_KINEMATIC)
      if (!hit || hit.timeOfImpact > dist - 0.5) return true
      _v.copy(eye).addScaledVector(_d, hit.timeOfImpact)
      return contains(l.self, _v.x, _v.z)
    }
    // 가림 검사는 프레임마다 3개씩 돌아가며 (성능)
    for (let k = 0; k < Math.min(3, named.length); k++) {
      const l = named[turn.current++ % named.length]
      l.seen = l.pos.distanceTo(eye) < LABEL_RANGE && visible(l)
    }
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    named.forEach((l, i) => {
      const el = refs.current[i]
      if (el) el.style.display = l.seen && l.pos.distanceTo(eye) < LABEL_RANGE && frustum.containsPoint(_v.copy(l.pos)) ? 'block' : 'none'
    })
  })
  return (
    <>
      {named.map((l, i) => (
        <group key={l.id} ref={(g) => { groups.current[i] = g }} position={l.pos}>
          <Html center zIndexRange={[10, 0]}>
            <div ref={(el) => { refs.current[i] = el }} className="label" style={{ display: 'none' }}>{l.name}</div>
          </Html>
        </group>
      ))}
    </>
  )
}
