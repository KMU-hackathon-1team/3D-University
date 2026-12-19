import { useSyncExternalStore } from 'react'
import type { Mission, Pin } from '../api'

// 화면 UI(GameOverlay)가 받은 미션·글을 3D 장면(Canvas 안)에 넘기는 작은 저장소
type Marks = { missions: Mission[]; pins: Pin[]; placeIds: string[]; rev: number } // rev: 글을 새로 남길 때마다 +1 (3D 글판 다시 받기)
let state: Marks = { missions: [], pins: [], placeIds: [], rev: 0 }
const subs = new Set<() => void>()

export function setMarks(next: Partial<Marks>) {
  state = { ...state, ...next }
  subs.forEach((f) => f())
}
export const useMarks = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)
