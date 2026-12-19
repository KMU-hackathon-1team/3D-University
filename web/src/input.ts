// 키보드·마우스 입력과 카메라 모드를 컴포넌트끼리 공유
export const keys: Record<string, boolean> = {}
export const look = { yaw: 0, pitch: 0.35 } // 걷기 모드 3인칭 궤도
export const free = { yaw: 0, pitch: -0.3 } // 자유 카메라 시선
export const stick = { x: 0, y: 0 } // 터치 조이스틱 (-1~1, y는 앞으로 +)
export const touch = matchMedia('(pointer: coarse)').matches // 휴대폰·태블릿: 렌더 해상도·그림자 낮춤
// 주소에 ?cam=x,y,z,yaw,pitch 를 붙이면 그 자리에서 자유 카메라로 시작 (특정 지점 공유·확인용)
export const startCam = new URLSearchParams(location.search).get('cam')?.split(',').map(Number) ?? null
export const mode = { current: (startCam ? 'free' : 'walk') as 'walk' | 'free' }
if (startCam) { free.yaw = startCam[3] ?? 0; free.pitch = startCam[4] ?? -0.3 }

export function attachInput(canvas: HTMLElement, onToggle: (m: 'walk' | 'free') => void) {
  const down = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest?.('input, textarea')) return // 글 쓰는 중엔 캐릭터 조작 안 함
    keys[e.code] = true
    if (e.code === 'KeyF' && !e.repeat) {
      mode.current = mode.current === 'walk' ? 'free' : 'walk'
      if (mode.current === 'free') { free.yaw = look.yaw; free.pitch = -look.pitch }
      onToggle(mode.current)
    }
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault()
  }
  const up = (e: KeyboardEvent) => { keys[e.code] = false }
  const blur = () => { for (const k in keys) keys[k] = false }
  const turn = (dx: number, dy: number) => {
    if (mode.current === 'walk') {
      look.yaw -= dx
      look.pitch = Math.min(1.3, Math.max(-0.2, look.pitch + dy))
    } else {
      free.yaw -= dx
      free.pitch = Math.min(1.5, Math.max(-1.5, free.pitch - dy))
    }
  }
  const move = (e: MouseEvent) => {
    if (document.pointerLockElement === canvas) turn(e.movementX * 0.0025, e.movementY * 0.0025)
  }
  // 터치: 화면을 끌어서 시점 돌리기 (포인터 잠금이 없는 모바일용)
  let last: { id: number; x: number; y: number } | null = null
  const tDown = (e: PointerEvent) => { if (e.pointerType === 'touch' && !last) last = { id: e.pointerId, x: e.clientX, y: e.clientY } }
  const tMove = (e: PointerEvent) => {
    if (last?.id !== e.pointerId) return
    turn((e.clientX - last.x) * 0.006, (e.clientY - last.y) * 0.006)
    last = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  const tUp = (e: PointerEvent) => { if (last?.id === e.pointerId) last = null }
  const click = (e: MouseEvent) => { if (!(e as PointerEvent).pointerType || (e as PointerEvent).pointerType === 'mouse') canvas.requestPointerLock() }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  window.addEventListener('mousemove', move)
  canvas.addEventListener('click', click)
  canvas.addEventListener('pointerdown', tDown)
  window.addEventListener('pointermove', tMove)
  window.addEventListener('pointerup', tUp)
  window.addEventListener('pointercancel', tUp)
  return () => {
    canvas.removeEventListener('pointerdown', tDown)
    window.removeEventListener('pointermove', tMove)
    window.removeEventListener('pointerup', tUp)
    window.removeEventListener('pointercancel', tUp)
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', blur)
    window.removeEventListener('mousemove', move)
    canvas.removeEventListener('click', click)
  }
}
