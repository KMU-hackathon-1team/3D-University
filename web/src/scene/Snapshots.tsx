// /explore?shot : 장소마다 그 자리에서 가장 가까운 건물 쪽을 본 장면을 찍어 public/shots/<id>.jpg 로 저장 (개발 서버 전용, vite.config의 save-shots)
// 사진이 없는 장소는 장소 상세에서 이 사진을 대신 씀
// /explore?shot=<id>&to=places|missions&x=&z= : 그 자리 하나만 찍어 서버(/api/<to>/<id>/photo)에 올리고 부모 창(관리 페이지)에 알림
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import type * as THREE from 'three'
import { centroid, type Building } from '../buildings/kit'
import { SPOTS } from '../constants/spots'
import { heightAt } from '../terrain'
import { mode } from '../input'
import { focus } from './Player'

const params = new URLSearchParams(location.search)
export const SHOT = params.has('shot')
// 관리 페이지가 새 장소 사진으로 찍어 달라고 할 때 (하나만)
const ONE = params.get('shot') ? { id: params.get('shot')!, name: '', x: Number(params.get('x')), z: Number(params.get('z')) } : null
const TO = params.get('to') === 'missions' ? 'missions' : 'places' // 장소 사진 또는 미션 사진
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
      const targets = ONE ? [[ONE.id, ONE] as const] : Object.entries(SPOTS)
      for (const [id, s] of targets) {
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
        if (ONE) {
          const body = new FormData()
          if (blob) body.append('photo', blob, 'shot.jpg')
          const res = blob && await fetch(`/api/${TO}/${encodeURIComponent(id)}/photo`, {
            method: 'POST', body, credentials: 'include', headers: { 'X-Admin-Token': localStorage.getItem('adminToken') ?? '' },
          }).catch(() => null)
          window.parent.postMessage({ shot: id, ok: !!res?.ok }, location.origin)
        } else if (blob) await fetch(`/__shot?id=${id}`, { method: 'POST', body: blob })
      }
      document.title = 'shots done'
    })()
    return () => { stop = true }
  }, [ready, buildings, gl, scene, camera])
  return null
}
