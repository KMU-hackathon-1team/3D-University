// /explore?shot : 장소마다 그 자리에서 가장 가까운 건물 쪽을 본 장면을 찍어 public/shots/<id>.jpg 로 저장 (개발 서버 전용, vite.config의 save-shots)
// 사진이 없는 장소는 장소 상세에서 이 사진을 대신 씀
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import type * as THREE from 'three'
import { centroid, type Building } from '../buildings/kit'
import { SPOTS } from '../constants/spots'
import { heightAt } from '../terrain'
import { mode } from '../input'
import { focus } from './Player'

export const SHOT = new URLSearchParams(location.search).has('shot')
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function Snapshots({ buildings, ready }: { buildings: Building[]; ready: boolean }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    if (!ready) return
    let stop = false
    mode.current = 'free' // 걷기 카메라가 시점을 덮어쓰지 않게
    const centers = buildings.map((b) => ({ name: b.name, c: centroid(b.footprint) }))
    ;(async () => {
      await sleep(3000) // 땅 맞추기·그림자가 자리 잡게
      gl.setSize(800, 600, false)
      const cam = camera as THREE.PerspectiveCamera
      cam.aspect = 4 / 3
      cam.updateProjectionMatrix()
      for (const [id, s] of Object.entries(SPOTS)) {
        if (stop) return
        // 장소 이름과 같은 건물(미래관 등)이 있으면 그 건물, 없으면 가장 가까운 건물 쪽을 봄
        const d = (c: [number, number]) => Math.hypot(c[0] - s.x, c[1] - s.z)
        const [bx, bz] = (centers.find((b) => b.name === s.name) ?? centers.reduce((a, b) => (d(b.c) < d(a.c) ? b : a))).c
        const y = heightAt(s.x, s.z) + 2.5
        focus.set(s.x, y, s.z) // 그림자를 이 자리로
        await sleep(500)
        camera.position.set(s.x, y, s.z)
        camera.lookAt(bx, heightAt(bx, bz) + 6, bz)
        gl.render(scene, camera)
        const blob = await new Promise<Blob | null>((r) => gl.domElement.toBlob(r, 'image/jpeg', 0.82))
        if (blob) await fetch(`/__shot?id=${id}`, { method: 'POST', body: blob })
      }
      document.title = 'shots done'
    })()
    return () => { stop = true }
  }, [ready, buildings, gl, scene, camera])
  return null
}
