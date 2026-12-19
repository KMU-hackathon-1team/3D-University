import { Suspense, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Environment, Sky } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import { attachInput, mode as inputMode } from './input'
import { carveCorridors, flattenToEdge, setTerrain, sinkTo } from './terrain'
import { KMU, SCENE_MODE } from './sceneMode'
import { PLAZAS, SINK, applyPathFixes } from './scene/manual'
import { Buildings } from './buildings/Buildings'
import { MODELS } from './buildings/models'
import type { Building } from './buildings/kit'
import { Player } from './scene/Player'
import { FreeCam } from './scene/FreeCam'
import { BASE, Ground, Labels, Sun, Trees, type Green, type Meta, type PathData } from './scene/World'
import { ROAD_W, Streets, WALK_W, sinkUnderStreets, type Details } from './scene/Streets'
import { FitTerrain, ownedPaths } from './buildings/Buildings'

// 길 아래 땅을 깎을 길들. 부지에 맞춘 뒤(onFit)에도 한 번 더: 부지 둘레 땅이 길 위로 다시 솟지 않게 (부지 면은 그대로)
const corridors = (paths: PathData[]) => paths.filter((p) => !ownedPaths.has(p.id) && (ROAD_W[p.kind] || WALK_W[p.kind])).map((p) => ({ points: p.points, w: ROAD_W[p.kind] ?? WALK_W[p.kind] }))
// 외곽선 넓이 (가장 큰 pitch = 대운동장)
const area = (p: [number, number][]) => Math.abs(p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0)) / 2

type Data = { meta: Meta; buildings: Building[]; paths: PathData[]; greens: Green[]; details: Details }

function Input({ onMode }: { onMode: (m: 'walk' | 'free') => void }) {
  const { gl } = useThree()
  useEffect(() => attachInput(gl.domElement, onMode), [gl, onMode])
  return null
}

export default function App() {
  const [data, setData] = useState<Data | null>(null)
  const [mode, setMode] = useState<'walk' | 'free'>(inputMode.current)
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
      setData({ meta, buildings, paths: fixed, greens, details })
    })
  }, [])

  return (
    <>
      <Canvas shadows camera={{ fov: 60, near: 0.3, far: 3000 }}>
        <Input onMode={setMode} />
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
                <Buildings buildings={data.buildings} />
                {!KMU && <Streets paths={data.paths} details={data.details} buildings={data.buildings} />}
                <Player />
                <Labels buildings={KMU ? data.buildings.filter((b) => MODELS[b.id]) : data.buildings} />
              </Physics>
              {!KMU && <Trees greens={data.greens} buildings={data.buildings} paths={data.paths} meta={data.meta} />}
            </FitTerrain>
          )}
        </Suspense>
        <FreeCam />
      </Canvas>
      <div className="hud">
        <b>3D 국민대학교</b> · <span className="mode">{mode === 'walk' ? '걷기 모드' : '자유 카메라'}</span> (F로 전환)
        <div>
          {mode === 'walk'
            ? '화면 클릭 후 마우스로 시점 · WASD 이동 · Shift 달리기 · Space 점프'
            : '화면 클릭 후 마우스로 시점 · WASD 이동 · Space/E 위 · Ctrl/Q 아래 · Shift 빠르게'}
          {' · Esc 마우스 해제'}
        </div>
        <div className="attr">© OpenStreetMap contributors{SCENE_MODE === 'legacy' ? ' · Imagery © Esri' : ''}</div>
      </div>
    </>
  )
}
