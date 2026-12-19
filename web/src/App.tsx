import GameOverlay from './components/game/GameOverlay'
import type { Place } from './types/place'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Sky, useProgress } from '@react-three/drei'
import { useLocation, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'
import { spotFromUrl } from './constants/spots'
import TouchControls from './components/game/TouchControls'
import { SHOT, Snapshots } from './scene/Snapshots'
import { Physics } from '@react-three/rapier'
import { attachInput, mode as inputMode, touch } from './input'
import { carveCorridors, flattenToEdge, setTerrain, sinkTo } from './terrain'
import { KMU, SCENE_MODE } from './sceneMode'
import { PLAZAS, SINK, TREE_PATCHES, applyPathFixes } from './scene/manual'
import { Buildings } from './buildings/Buildings'
import { MODELS } from './buildings/models'
import type { Building } from './buildings/kit'
import { Player } from './scene/Player'
import { MissionMarks, PostBoards } from './scene/Marks'
import { FreeCam } from './scene/FreeCam'
import { BASE, Courts, Ground, Labels, Sun, Trees, type Green, type Meta, type PathData } from './scene/World'
import { ROAD_W, Streets, WALK_W, sinkUnderStreets, type Details } from './scene/Streets'
import { FitTerrain, ownedPaths } from './buildings/Buildings'

// 길 아래 땅을 깎을 길들. 부지에 맞춘 뒤(onFit)에도 한 번 더: 부지 둘레 땅이 길 위로 다시 솟지 않게 (부지 면은 그대로)
const corridors = (paths: PathData[]) => paths.filter((p) => !ownedPaths.has(p.id) && (ROAD_W[p.kind] || WALK_W[p.kind])).map((p) => ({ points: p.points, w: ROAD_W[p.kind] ?? WALK_W[p.kind] }))
// 외곽선 넓이 (가장 큰 pitch = 대운동장)
const area = (p: [number, number][]) => Math.abs(p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0)) / 2

type Data = { meta: Meta; buildings: Building[]; paths: PathData[]; greens: Green[]; details: Details }

function Input() {
  const { gl } = useThree()
  useEffect(() => attachInput(gl.domElement), [gl])
  return null
}

/** 같은 Suspense 안의 모델·텍스처가 다 풀리고 몇 프레임 그린 뒤 알림 (셰이더 컴파일 끊김을 가림막 뒤에서) */
function FirstFrames({ onReady }: { onReady: () => void }) {
  const n = useRef(0)
  useFrame(() => { if (++n.current === 3) onReady() })
  return null
}

/** visible=false: 로비에 나가 있는 동안 숨겨 두고 그리기만 멈춤 (다시 들어오면 불러오기 없이 바로) */
export default function App({ places, visible = true }: { places: Place[]; visible?: boolean }) {
  const [data, setData] = useState<Data | null>(null)
  const mode = inputMode.current // ?cam= 으로 들어왔을 때만 자유 카메라
  const navigate = useNavigate()
  // 다시 들어올 때 주소(?place, ?mission)가 바뀌었으면 그 장소에서 다시 시작
  const { search } = useLocation()
  const entry = useRef(search)
  if (visible) entry.current = search
  const capture = useRef<() => string>(() => '')
  const { active, progress } = useProgress() // GLB·텍스처 로딩
  const [drawn, setDrawn] = useState(false)
  const [done, setDone] = useState(false)
  // 한 번 다 불러오면 끝: 로더가 파일을 차례로 더 받으며 active가 잠깐 꺼졌다 켜져도 다시 덮지 않음
  useEffect(() => { if (drawn && !active) setDone(true) }, [drawn, active])
  // 받을 파일 수가 늘면 progress가 뒤로 가므로 가장 높았던 값만 보여 줌 (끝나기 전엔 99%까지)
  const shown = useRef(0)
  shown.current = done ? 100 : Math.min(99, Math.max(shown.current, data ? progress : 0))
  useEffect(() => {
    const get = (f: string) => fetch(BASE + f).then((r) => r.json())
    Promise.all([get('meta.json'), get('buildings.json'), get('paths.json'), get('greens.json'), get('details.json'), // terrain-kmu.json이 있으면 그 지형, 없으면 AWS 지형
      fetch(BASE + 'terrain-kmu.json').then((r) => r.json()).catch(() => get('terrain.json'))]).then(([meta, buildings, paths, greens, details, terrain]) => {
      // 다른 요소들이 heightAt을 쓰기 전에. 운동장·코트는 평평하게
      const pitches = details.lines.filter((l: { kind: string }) => l.kind.startsWith('pitch')).map((l: { points: [number, number][] }) => l.points)
      const fixed = applyPathFixes(paths)
      if (KMU) setTerrain(terrain) // 상세 지형 그대로 (모델이 이 높이에 맞춰져 있음)
      else {
        setTerrain(terrain, PLAZAS.map((p) => p.polygon))
        // 찻길·보행로 아래 땅을 길 높이로 깎거나 메움: 땅이 길 위로 튀어나오거나 길이 옆으로 기울지 않게
        carveCorridors(corridors(fixed))
        // 운동장·코트: 길을 맞춘 뒤, 둘레 높이로 완전 평지
        for (const p of pitches) flattenToEdge(p)
        sinkTo(SINK) // 모델 부지 위로 솟은 땅을 부지 아래로
      }
      setData({ meta, buildings, paths: fixed, greens: [...greens, ...TREE_PATCHES], details })
    })
  }, [])

  return (
    // 다른 화면과 같은 모바일 폭 틀 (하단바 없이 전체화면 게임)
    <div hidden={!visible} className="game relative mx-auto h-dvh w-full max-w-[480px] overflow-hidden bg-[#E7F3F8]">
      <Canvas frameloop={visible ? 'always' : 'never'} onCreated={({ gl, scene, camera }) => {
        capture.current = () => {
          gl.render(scene, camera)
          return gl.domElement.toDataURL("image/jpeg", 0.9)
        }
      }} shadows dpr={[1, touch ? 1.5 : 2]} camera={{ fov: 60, near: 0.3, far: 3000 }} style={{ touchAction: 'none' }}>
        {visible && <Input />}
        <Sky sunPosition={[120, 200, 80]} />
        <fog attach="fog" args={['#cfe0ee', 350, 1500]} />
        <Sun />
        {/* 환경광: Poly Haven CC0 HDRI (모델 재질이 어둡지 않게) */}
        <Suspense fallback={null}><Environment files={import.meta.env.BASE_URL + 'hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr'} environmentIntensity={0.6} /></Suspense>
        <Suspense fallback={null}>
          {data && (
            <FitTerrain buildings={data.buildings} onFit={KMU ? undefined : () => carveCorridors(corridors(data.paths))} onDone={KMU ? undefined : () => sinkUnderStreets(data.paths)}>
              <Physics>
                <Ground meta={data.meta} field={data.greens.filter((g) => g.kind === 'pitch').sort((a, b) => area(b.polygon) - area(a.polygon))[0]?.polygon} />
                {!KMU && <Courts meta={data.meta} courts={data.details.lines.filter((l) => l.kind === 'pitch:basketball').map((l) => l.points)} />}
                <Buildings buildings={data.buildings} />
                {!KMU && <Streets paths={data.paths} details={data.details} buildings={data.buildings} />}
                <Player key={entry.current} />
                {mode === 'walk' && <Suspense fallback={null}><MissionMarks /><PostBoards /></Suspense>}
                <Labels buildings={KMU ? data.buildings.filter((b) => MODELS[b.id]) : data.buildings} />
              </Physics>
              <FirstFrames onReady={() => setDrawn(true)} />
              {!KMU && <Trees greens={data.greens} buildings={data.buildings} paths={data.paths} meta={data.meta} />}
            </FitTerrain>
          )}
        </Suspense>
        <FreeCam />
        {SHOT && data && <Snapshots buildings={data.buildings} ready={done} />}
      </Canvas>
      {/* 지도 데이터 출처 (조작 안내 상자는 없앰: 터치 버튼·키보드로 바로 조작) */}
      <div className="pointer-events-none absolute bottom-1 left-1/2 z-10 -translate-x-1/2 text-[10px] whitespace-nowrap text-white/80 [text-shadow:0_0_3px_rgba(0,0,0,0.6)]">
        © OpenStreetMap contributors{SCENE_MODE === 'legacy' ? ' · Imagery © Esri' : ''}
      </div>
      <button
        type="button"
        aria-label="탐험 나가기"
        onClick={() => navigate('/')}
        className="absolute top-4 right-4 z-20 flex h-10 w-10 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-white text-[#453731] shadow-sm focus-visible:outline-2"
      >
        <X size={20} aria-hidden="true" />
      </button>
      {visible && mode === 'walk' && done && <TouchControls />}
      {visible && !SHOT && done && mode === 'walk' && <GameOverlay key={entry.current} places={places} capture={() => capture.current()} />}
      {!done && <Loading progress={shown.current} />}
    </div>
  )
}

/** G1 입장 화면: 3D 캠퍼스를 다 불러올 때까지 덮어 둠 */
function Loading({ progress }: { progress: number }) {
  const where = spotFromUrl()?.name ?? '본부관'
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#E7F3F8] px-10 font-noto text-[#453731]" role="status" aria-live="polite">
      <p className="font-jua text-2xl">{where}에서 출발!</p>
      <div className="mt-2 h-2 w-full max-w-60 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-[#39D65A] transition-[width]" style={{ width: `${progress}%` }} />
      </div>
      <p className="text-xs">캠퍼스 불러오는 중 {Math.round(progress)}%</p>
      <p className="mt-6 text-center text-[11px] text-[#948B84]">Tip. 미션 장소나 게시물이 있는 장소 근처로 가 보세요</p>
    </div>
  )
}
