import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useEffect } from 'react'
import { free, keys, mode, startCam } from '../input'
import { focus } from './Player'
import { heightAt } from '../terrain'

const f = new THREE.Vector3(), r = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), lookAt = new THREE.Vector3()

/** 자유 카메라: 충돌 없이 날아다님. WASD 이동, Space/E 위, Ctrl/Q 아래, Shift 빠르게 */
export function FreeCam() {
  const { camera } = useThree()
  useEffect(() => { if (startCam) camera.position.set(startCam[0], startCam[1], startCam[2]) }, [camera])
  useFrame((_, dtRaw) => {
    if (mode.current !== 'free') return
    const dt = Math.min(dtRaw, 0.05)
    const speed = (keys.ShiftLeft || keys.ShiftRight ? 80 : 25) * dt
    f.set(-Math.sin(free.yaw) * Math.cos(free.pitch), Math.sin(free.pitch), -Math.cos(free.yaw) * Math.cos(free.pitch))
    r.crossVectors(f, up).normalize()
    const fw = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0)
    const st = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0)
    const ud = (keys.Space || keys.KeyE ? 1 : 0) - (keys.ControlLeft || keys.KeyQ ? 1 : 0)
    camera.position.addScaledVector(f, fw * speed).addScaledVector(r, st * speed)
    camera.position.y = Math.max(heightAt(camera.position.x, camera.position.z) + 0.5, camera.position.y + ud * speed)
    camera.lookAt(lookAt.copy(camera.position).add(f))
    focus.copy(camera.position)
  })
  return null
}
