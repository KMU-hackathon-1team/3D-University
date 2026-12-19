import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, useAnimations, useGLTF } from '@react-three/drei'
import { useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import { api, type Detail, type Mission } from '../api'
import { SPOTS } from '../constants/spots'
import { heightAt } from '../terrain'
import { focus } from './Player'
import { useMarks } from './markStore'

const BOKSL = import.meta.env.BASE_URL + 'models/boksl.glb'
const _top = new THREE.Vector3()
const FUR_RANGE = 45 // 이보다 멀면 털 껍질(22겹) 숨김: 멀리선 차이가 안 보여서
const POST_RANGE = 40 // 이 안의 글만 3D 글판으로 그림

/** 모델 부지·땅 맨 위 높이 (rapier 광선). 충돌체가 아직 없으면 지형 높이 */
function useGround() {
  const { world, rapier } = useRapier()
  return (x: number, z: number) => {
    const hit = world.castRay(new rapier.Ray({ x, y: 1000, z }, { x: 0, y: -1, z: 0 }), 2000, true, rapier.QueryFilterFlags.EXCLUDE_KINEMATIC)
    return hit ? 1000 - hit.timeOfImpact : heightAt(x, z)
  }
}
/** 충돌체 수가 바뀔 때마다(모델이 늦게 들어옴) 바닥 높이를 다시 잼 */
function useGroundY(x: number, z: number, onY: (y: number) => void) {
  const { world } = useRapier()
  const ground = useGround()
  const n = useRef(-1)
  useFrame(() => {
    if (world.colliders.len() === n.current) return
    n.current = world.colliders.len()
    onY(ground(x, z))
  })
}

// 바닥 빛 원: 가운데는 은은하게, 가장자리는 밝은 테
const glow = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,248,190,0.55)')
  r.addColorStop(0.72, 'rgba(255,236,120,0.35)')
  r.addColorStop(0.86, 'rgba(255,255,230,1)')
  r.addColorStop(1, 'rgba(255,236,120,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})()

/** 안 한 미션마다 복슬이 + 바닥 빛 원 (항상 보임) */
export function MissionMarks() {
  const { missions } = useMarks()
  const todo = missions.filter((m) => !m.done)
  // 같은 자리 미션(정문·미래관)이 겹치지 않게 옆으로 4m씩 (장소로 바로 들어오면 그 자리에 서니 3m 비켜 둠)
  return <>{todo.map((m, i) => <Boksl key={m.id} m={m} x={m.x + 3 + 4 * todo.slice(0, i).filter((o) => o.x === m.x && o.z === m.z).length} z={m.z} />)}</>
}

function Boksl({ m, x, z }: { m: Mission; x: number; z: number }) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const { scene, animations } = useGLTF(BOKSL)
  const { c, fur } = useMemo(() => {
    const c = scene.clone()
    const fur: THREE.Object3D[] = []
    c.traverse((o) => {
      if (o.name.startsWith('FurShell')) fur.push(o)
      else if ((o as THREE.Mesh).isMesh) o.castShadow = true
    })
    return { c, fur }
  }, [scene])
  const { actions } = useAnimations(animations, body)
  useEffect(() => {
    actions.Bounce?.play()
    actions.Blink?.play()
  }, [actions])
  useGroundY(x, z, (y) => root.current?.position.set(x, y, z))
  const badge = useRef<HTMLDivElement>(null)
  const hidCheck = useRef(-1)
  const { world, rapier } = useRapier()
  useFrame(({ clock, camera }) => {
    // 건물에 가려지면 머리 위 표시 숨김 (Html은 늘 맨 위에 그려져서). 0.25초마다 카메라→표시 광선
    if (badge.current && root.current && (clock.elapsedTime * 4 | 0) !== hidCheck.current) {
      hidCheck.current = clock.elapsedTime * 4 | 0
      _top.set(0, 2.2, 0).add(root.current.position).sub(camera.position)
      const dist = _top.length()
      const hit = world.castRay(new rapier.Ray(camera.position, _top.divideScalar(dist)), dist - 1, true, rapier.QueryFilterFlags.EXCLUDE_KINEMATIC)
      badge.current.style.display = hit ? 'none' : ''
    }
    const g = root.current
    if (!g || !body.current) return
    const d = Math.hypot(focus.x - x, focus.z - z)
    const near = d < FUR_RANGE
    if (fur[0] && fur[0].visible !== near) fur.forEach((o) => { o.visible = near })
    body.current.rotation.y = Math.atan2(focus.x - x, focus.z - z) // 플레이어 쪽을 봄
    const s = 1 + Math.sin(clock.elapsedTime * 3) * 0.06
    ring.current?.scale.set(s, s, 1)
  })
  return (
    <group ref={root} position={[x, heightAt(x, z), z]}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.08} renderOrder={1}>
        <circleGeometry args={[2.5, 48]} />
        <meshBasicMaterial map={glow} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-4} />
      </mesh>
      <group ref={body} scale={0.75}>
        <primitive object={c} />
      </group>
      {/* 멀리서도 찾게 머리 위 표시 (화면 크기 고정) */}
      <Html center position={[0, 2.2, 0]} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={badge} className="mission-badge">{m.emoji} 미션</div>
      </Html>
    </group>
  )
}
useGLTF.preload(BOKSL)

type Board = { id: string; x: number; z: number; emoji: string; text: string; likes: number; author: string }

/** 가까운(POST_RANGE) 장소 글·핀 글만 3D 글판으로. 멀어지면 내려서 DOM·메시를 안 둠 */
export function PostBoards() {
  const { pins, placeIds, rev } = useMarks()
  const [near, setNear] = useState<string[]>([]) // 범위 안 장소 id + 핀 id
  const [posts, setPosts] = useState<Record<string, Board[]>>({}) // 장소 id → 글판
  useEffect(() => {
    const t = setInterval(() => {
      const ids = [
        ...placeIds.filter((id) => SPOTS[id] && Math.hypot(SPOTS[id].x - focus.x, SPOTS[id].z - focus.z) < POST_RANGE),
        ...pins.filter((p) => Math.hypot(p.x - focus.x, p.z - focus.z) < POST_RANGE).map((p) => p.id),
      ]
      setNear((old) => (old.join() === ids.join() ? old : ids))
    }, 500)
    return () => clearInterval(t)
  }, [pins, placeIds])
  const nearPlaces = near.filter((id) => SPOTS[id]).join()
  useEffect(() => {
    // 범위에 들어온 장소 글을 받음 (글을 새로 남기면 rev가 바뀌어 다시)
    const controller = new AbortController()
    for (const id of nearPlaces ? nearPlaces.split(',') : []) {
      api<Detail>(`places/${id}`, { signal: controller.signal }).then((d) => {
        const s = SPOTS[id]
        const top = d.posts.slice(0, 3)
        // 장소 둘레에 부채꼴로 세움
        setPosts((all) => ({ ...all, [id]: top.map((p, i) => {
          const a = (i - (top.length - 1) / 2) * 0.9
          return { ...p, x: s.x + Math.sin(a) * 5, z: s.z + Math.cos(a) * 5 }
        }) }))
      }).catch(() => {})
    }
    return () => controller.abort()
  }, [nearPlaces, rev])
  const boards = near.flatMap((id) => posts[id] ?? pins.filter((p) => p.id === id))
  return <>{boards.map((b) => <PostBoard key={b.id} b={b} />)}</>
}

function PostBoard({ b }: { b: Board }) {
  const root = useRef<THREE.Group>(null)
  const card = useRef<HTMLDivElement>(null)
  useGroundY(b.x, b.z, (y) => root.current?.position.set(b.x, y, b.z))
  const { camera } = useThree()
  // 멀수록 작게, 단 너무 작거나(먼 곳) 화면을 덮을 만큼(바로 앞) 커지지 않게
  useFrame(() => {
    if (!card.current || !root.current) return
    const d = camera.position.distanceTo(root.current.position)
    card.current.style.transform = `scale(${Math.min(1, Math.max(0.5, 9 / d))})`
  })
  return (
    <group ref={root} position={[b.x, heightAt(b.x, b.z), b.z]}>
      <mesh position-y={1.4} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 2.8, 6]} />
        <meshStandardMaterial color="#8a6a52" />
      </mesh>
      <Html center position={[0, 3.4, 0]} zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={card} className="post-board">
          <p>{b.emoji} {b.text}</p>
          <span>♥ {b.likes} · {b.author}</span>
        </div>
      </Html>
    </group>
  )
}
