import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Html, Sky } from '@react-three/drei'
import { CapsuleCollider, CuboidCollider, Physics, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Building = { id: string; name: string | null; height: number; footprint: [number, number][] }
type Meta = { sizeX: number; sizeZ: number }
const BASE = import.meta.env.BASE_URL + 'data/'
const SPAWN = { x: 115, y: 3, z: 35 } // 본부관 앞

// 플레이어 위치를 컴포넌트끼리 공유 (라벨 거리 계산용)
const playerPos = new THREE.Vector3()
const keys: Record<string, boolean> = {}
const look = { yaw: 0, pitch: 0.35 }

function Ground({ meta }: { meta: Meta }) {
  const tex = useLoader(THREE.TextureLoader, BASE + 'satellite.jpg')
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return (
    <RigidBody type="fixed" colliders={false}>
      <CuboidCollider args={[meta.sizeX / 2 + 200, 1, meta.sizeZ / 2 + 200]} position={[0, -1, 0]} />
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[meta.sizeX, meta.sizeZ]} />
        <meshStandardMaterial map={tex} />
      </mesh>
      {/* 위성사진 바깥은 녹색 바닥 */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.05}>
        <planeGeometry args={[meta.sizeX + 400, meta.sizeZ + 400]} />
        <meshStandardMaterial color="#6b8f5a" />
      </mesh>
    </RigidBody>
  )
}

function Buildings({ buildings }: { buildings: Building[] }) {
  const geometry = useMemo(() => {
    const geos = buildings.map((b) => {
      // 모양을 (x, -z) 평면에 그리고 X축 -90° 회전 → 돌출 방향이 +y
      const shape = new THREE.Shape(b.footprint.map(([x, z]) => new THREE.Vector2(x, -z)))
      const g = new THREE.ExtrudeGeometry(shape, { depth: b.height, bevelEnabled: false })
      g.rotateX(-Math.PI / 2)
      return g.toNonIndexed()
    })
    const merged = mergeGeometries(geos)!
    geos.forEach((g) => g.dispose())
    merged.computeVertexNormals()
    return merged
  }, [buildings])
  return (
    <RigidBody type="fixed" colliders="trimesh">
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#e8e4dc" roughness={0.9} />
      </mesh>
    </RigidBody>
  )
}

function Labels({ buildings }: { buildings: Building[] }) {
  const named = useMemo(
    () =>
      buildings
        .filter((b) => b.name)
        .map((b) => {
          const n = b.footprint.length
          const cx = b.footprint.reduce((s, p) => s + p[0], 0) / n
          const cz = b.footprint.reduce((s, p) => s + p[1], 0) / n
          return { id: b.id, name: b.name!, pos: new THREE.Vector3(cx, b.height + 4, cz) }
        }),
    [buildings],
  )
  const refs = useRef<(HTMLDivElement | null)[]>([])
  useFrame(() => {
    named.forEach((l, i) => {
      const el = refs.current[i]
      if (el) el.style.display = l.pos.distanceTo(playerPos) < 150 ? 'block' : 'none'
    })
  })
  return (
    <>
      {named.map((l, i) => (
        <Html key={l.id} position={l.pos} center>
          <div ref={(el) => { refs.current[i] = el }} className="label">{l.name}</div>
        </Html>
      ))}
    </>
  )
}

function Player() {
  const body = useRef<RapierRigidBody>(null)
  const { world } = useRapier()
  const { camera, gl } = useThree()
  const vy = useRef(0)
  const ctrl = useRef<ReturnType<typeof world.createCharacterController> | null>(null)
  // effect 안에서 생성: StrictMode의 cleanup→재실행에도 해제된 컨트롤러를 쓰지 않게
  useEffect(() => {
    const c = world.createCharacterController(0.05)
    c.enableAutostep(0.5, 0.3, true)
    c.enableSnapToGround(0.5)
    c.setMaxSlopeClimbAngle((50 * Math.PI) / 180)
    ctrl.current = c
    return () => { ctrl.current = null; world.removeCharacterController(c) }
  }, [world])

  useEffect(() => {
    const down = (e: KeyboardEvent) => { keys[e.code] = true }
    const up = (e: KeyboardEvent) => { keys[e.code] = false }
    const move = (e: MouseEvent) => {
      if (document.pointerLockElement !== gl.domElement) return
      look.yaw -= e.movementX * 0.0025
      look.pitch = THREE.MathUtils.clamp(look.pitch + e.movementY * 0.0025, -0.2, 1.3)
    }
    const click = () => gl.domElement.requestPointerLock()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('mousemove', move)
    gl.domElement.addEventListener('click', click)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('mousemove', move)
      gl.domElement.removeEventListener('click', click)
    }
  }, [gl])

  useFrame((_, dtRaw) => {
    const rb = body.current
    const controller = ctrl.current
    if (!rb || !controller) return
    const dt = Math.min(dtRaw, 0.05)
    const speed = keys.ShiftLeft || keys.ShiftRight ? 14 : 6
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)
    const s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0)
    // 카메라가 보는 방향 기준으로 이동
    const fwd = new THREE.Vector3(-Math.sin(look.yaw), 0, -Math.cos(look.yaw))
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x)
    const dir = fwd.multiplyScalar(f).add(right.multiplyScalar(s))
    if (dir.lengthSq() > 0) dir.normalize().multiplyScalar(speed * dt)

    if (controller.computedGrounded()) vy.current = keys.Space ? 7 : -1
    else vy.current -= 20 * dt
    controller.computeColliderMovement(rb.collider(0), { x: dir.x, y: vy.current * dt, z: dir.z })
    const m = controller.computedMovement()
    const p = rb.translation()
    let next = { x: p.x + m.x, y: p.y + m.y, z: p.z + m.z }
    if (next.y < -30) next = { ...SPAWN } // 떨어지면 리스폰
    rb.setNextKinematicTranslation(next)
    playerPos.set(next.x, next.y, next.z)

    // 3인칭 카메라
    const dist = 10
    const t = new THREE.Vector3(next.x, next.y + 1.5, next.z)
    camera.position.set(
      t.x + Math.sin(look.yaw) * Math.cos(look.pitch) * dist,
      t.y + Math.sin(look.pitch) * dist,
      t.z + Math.cos(look.yaw) * Math.cos(look.pitch) * dist,
    )
    camera.lookAt(t)
  })

  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[SPAWN.x, SPAWN.y, SPAWN.z]}>
      <CapsuleCollider args={[0.5, 0.4]} />
      <mesh>
        <capsuleGeometry args={[0.4, 1, 4, 12]} />
        <meshStandardMaterial color="#1f5fbf" />
      </mesh>
    </RigidBody>
  )
}

export default function App() {
  const [data, setData] = useState<{ meta: Meta; buildings: Building[] } | null>(null)
  useEffect(() => {
    Promise.all([fetch(BASE + 'meta.json').then((r) => r.json()), fetch(BASE + 'buildings.json').then((r) => r.json())]).then(
      ([meta, buildings]) => setData({ meta, buildings }),
    )
  }, [])

  return (
    <>
      <Canvas camera={{ fov: 60, near: 0.1, far: 3000 }}>
        <Sky sunPosition={[200, 300, 100]} />
        <fog attach="fog" args={['#cfe0ee', 300, 1400]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[200, 300, 100]} intensity={1.6} />
        <Suspense fallback={null}>
          {data && (
            <Physics>
              <Ground meta={data.meta} />
              <Buildings buildings={data.buildings} />
              <Player />
            </Physics>
          )}
          {data && <Labels buildings={data.buildings} />}
        </Suspense>
      </Canvas>
      <div className="hud">
        <b>3D 국민대학교</b>
        <div>화면 클릭 후 마우스로 시점 회전 · WASD 이동 · Shift 달리기 · Space 점프 · Esc 마우스 해제</div>
        <div className="attr">© OpenStreetMap contributors · Imagery © Esri</div>
      </div>
    </>
  )
}
