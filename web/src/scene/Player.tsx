import { useEffect, useMemo, useRef } from 'react'
import { heightAt } from '../terrain'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { fly, keys, look, mode, stick } from '../input'
import { spotFromUrl } from '../constants/spots'

const HOME = { x: 115, z: 35 } // 본부관 앞
export const SPAWN = { ...HOME, y: 3 } // ?place=<id>면 그 장소 (y는 땅 높이를 읽은 뒤 정함)
/** 플레이어(걷기 모드) 또는 자유 카메라 위치. 라벨 거리·그림자 중심에 씀 */
export const focus = new THREE.Vector3(SPAWN.x, 0, SPAWN.z)

const MODELS = { rabbit: 'bunny_3d_2.glb', cat: 'cat_3d.glb' }
// 온보딩에서 고른 캐릭터 (없거나 깨졌으면 토끼)
function chosen(): keyof typeof MODELS {
  try { return JSON.parse(localStorage.getItem('onboardingProfile') ?? '')?.character === 'cat' ? 'cat' : 'rabbit' } catch { return 'rabbit' }
}
const SCALE = 0.62 // 모델 키 ~2.9 → 캡슐 높이 1.8에 맞춤
const FOOT = -0.9 // 캡슐 바닥 (반높이 0.5 + 반지름 0.4)

const fwd = new THREE.Vector3(), right = new THREE.Vector3(), dir = new THREE.Vector3(), target = new THREE.Vector3()

let greetingUntil = 0
export function greet() { greetingUntil = performance.now() + 1200 }

export function Player() {
  const body = useRef<RapierRigidBody>(null)
  const { world, rapier } = useRapier()
  const born = useRef(0) // 시작 후 지난 프레임 수
  const { camera } = useThree()
  const vy = useRef(0)
  const camY = useRef<number | null>(null)
  const model = useRef<THREE.Group>(null)
  const { scene } = useGLTF(import.meta.env.BASE_URL + 'models/' + MODELS[chosen()])
  const char = useMemo(() => {
    const c = scene.clone()
    c.traverse((o) => { o.castShadow = true })
    // 클립이 없는 모델이라 부위 메시를 직접 흔들어 걷게 함 (원래 위치 기억)
    const part = (n: string) => { const o = c.getObjectByName(n); return o ? { o, p: o.position.clone(), restZ: o.rotation.z } : null }
    return { c, parts: { fl: part('foot_L'), fr: part('foot_R'), al: part('arm_L'), ar: part('arm_R') } }
  }, [scene])
  const phase = useRef(0), amp = useRef(0)
  const ctrl = useRef<ReturnType<typeof world.createCharacterController> | null>(null)
  // effect 안에서 생성: StrictMode의 cleanup→재실행에도 해제된 컨트롤러를 쓰지 않게
  useMemo(() => {
    const { x, z } = spotFromUrl() ?? HOME // 페이지 이동 없이 다시 들어와도 매번 주소를 읽음
    Object.assign(SPAWN, { x, z, y: heightAt(x, z) + 2 })
    focus.set(x, 0, z)
  }, [])
  useEffect(() => {
    const c = world.createCharacterController(0.05)
    c.enableAutostep(0.6, 0.3, true) // 모델 부지 단(본부관 앞 포장 단 0.55m 등)을 걸어서 넘게
    c.enableSnapToGround(0.5)
    c.setMaxSlopeClimbAngle((50 * Math.PI) / 180)
    ctrl.current = c
    return () => { ctrl.current = null; world.removeCharacterController(c) }
  }, [world])

  useFrame((_, dtRaw) => {
    const rb = body.current, controller = ctrl.current
    if (!rb || !controller) return
    const dt = Math.min(dtRaw, 0.05)
    const walking = mode.current === 'walk'
    const speed = keys.ShiftLeft || keys.ShiftRight ? 14 : 6
    const f = walking ? (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + stick.y : 0
    const s = walking ? (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x : 0
    // 카메라가 보는 방향 기준으로 이동
    fwd.set(-Math.sin(look.yaw), 0, -Math.cos(look.yaw))
    right.set(-fwd.z, 0, fwd.x)
    dir.copy(fwd).multiplyScalar(f).addScaledVector(right, s)
    if (dir.lengthSq() > 0) dir.normalize().multiplyScalar(speed * dt)

    const flying = walking && fly.on
    if (flying) vy.current = ((keys.Space || keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0)) * 8
    else if (controller.computedGrounded()) vy.current = walking && keys.Space ? 7 : -1
    else vy.current -= 20 * dt
    controller.computeColliderMovement(rb.collider(0), { x: dir.x, y: vy.current * dt, z: dir.z })
    const m = controller.computedMovement()
    const p = rb.translation()
    // 시작 직후 2초 동안: 땅 높이(+2m)보다 높은 모델 바닥(본부관 앞 단 등) 아래에 갇혔으면 그 위로 올림 (모델 충돌체가 늦게 생겨도)
    if (born.current++ < 120) {
      const top = world.castRay(new rapier.Ray({ x: SPAWN.x, y: heightAt(SPAWN.x, SPAWN.z) + 20, z: SPAWN.z }, { x: 0, y: -1, z: 0 }), 40, true, rapier.QueryFilterFlags.EXCLUDE_KINEMATIC)
      const y = top && heightAt(SPAWN.x, SPAWN.z) + 20 - top.timeOfImpact + 1
      if (y && y > SPAWN.y) { SPAWN.y = y; rb.setNextKinematicTranslation({ ...SPAWN }); return }
    }
    let next = { x: p.x + m.x, y: p.y + m.y, z: p.z + m.z }
    if (next.y < heightAt(next.x, next.z) - 10) next = { ...SPAWN } // 떨어지면 리스폰
    rb.setNextKinematicTranslation(next)

    // 걷기 모션: 이동 방향으로 몸 돌리고, 발·팔 앞뒤로 흔들고, 몸을 살짝 통통·뒤뚱
    const g = model.current
    if (g) {
      const moving = dir.lengthSq() > 0
      amp.current = THREE.MathUtils.damp(amp.current, moving || flying ? 1 : 0, 10, dt) // 날 땐 제자리에서도 발을 저음
      if (moving || flying) phase.current += dt * (speed > 6 ? 16 : 11)
      if (moving) {
        const yaw = Math.atan2(dir.x, dir.z)
        let d = yaw - g.rotation.y
        d = Math.atan2(Math.sin(d), Math.cos(d)) // 가까운 쪽으로 회전
        g.rotation.y += d * Math.min(1, dt * 12)
      }
      const a = amp.current, sn = Math.sin(phase.current)
      g.position.y = FOOT + Math.abs(sn) * 0.08 * a
      g.rotation.z = sn * 0.08 * a
      const { fl, fr, al, ar } = char.parts
      const wave = Math.max(0, (greetingUntil - performance.now()) / 1200)
      if (ar) ar.o.rotation.z = ar.restZ + Math.sin(wave * Math.PI) * (1.8 + Math.sin(wave * 20) * 0.4)
      if (fl) fl.o.position.set(fl.p.x, fl.p.y + Math.max(0, sn) * 0.15 * a, fl.p.z + sn * 0.25 * a)
      if (fr) fr.o.position.set(fr.p.x, fr.p.y + Math.max(0, -sn) * 0.15 * a, fr.p.z - sn * 0.25 * a)
      if (al) al.o.position.set(al.p.x, al.p.y, al.p.z - sn * 0.15 * a)
      if (ar) ar.o.position.set(ar.p.x, ar.p.y, ar.p.z + sn * 0.15 * a)
    }
    if (!walking) return

    focus.set(next.x, next.y, next.z)
    // 3인칭 카메라
    const dist = 10
    // 턱을 오를 때 카메라가 툭 튀지 않게 높이만 부드럽게 따라감
    camY.current = camY.current === null ? next.y : THREE.MathUtils.damp(camY.current, next.y, 10, dt)
    target.set(next.x, camY.current + 1.5, next.z)
    camera.position.set(
      target.x + Math.sin(look.yaw) * Math.cos(look.pitch) * dist,
      target.y + Math.sin(look.pitch) * dist,
      target.z + Math.cos(look.yaw) * Math.cos(look.pitch) * dist,
    )
    camera.lookAt(target)
  })

  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[SPAWN.x, SPAWN.y, SPAWN.z]}>
      <CapsuleCollider args={[0.5, 0.4]} />
      <group ref={model} position={[0, FOOT, 0]} rotation={[0, Math.PI, 0]} scale={SCALE}>
        <primitive object={char.c} />
      </group>
    </RigidBody>
  )
}
