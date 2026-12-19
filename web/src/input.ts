// 키보드·마우스 입력과 카메라 모드를 컴포넌트끼리 공유
export const keys: Record<string, boolean> = {}
export const look = { yaw: 0, pitch: 0.35 } // 걷기 모드 3인칭 궤도
export const free = { yaw: 0, pitch: -0.3 } // 자유 카메라 시선
export const mode = { current: 'walk' as 'walk' | 'free' }

export function attachInput(canvas: HTMLElement, onToggle: (m: 'walk' | 'free') => void) {
  const down = (e: KeyboardEvent) => {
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
  const move = (e: MouseEvent) => {
    if (document.pointerLockElement !== canvas) return
    const dx = e.movementX * 0.0025, dy = e.movementY * 0.0025
    if (mode.current === 'walk') {
      look.yaw -= dx
      look.pitch = Math.min(1.3, Math.max(-0.2, look.pitch + dy))
    } else {
      free.yaw -= dx
      free.pitch = Math.min(1.5, Math.max(-1.5, free.pitch - dy))
    }
  }
  const click = () => canvas.requestPointerLock()
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  window.addEventListener('mousemove', move)
  canvas.addEventListener('click', click)
  return () => {
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', blur)
    window.removeEventListener('mousemove', move)
    canvas.removeEventListener('click', click)
  }
}
