import { Suspense, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import { attachInput } from './input'
import { Buildings } from './buildings/Buildings'
import type { Building } from './buildings/kit'
import { Player } from './scene/Player'
import { FreeCam } from './scene/FreeCam'
import { BASE, Ground, Labels, Sun, Trees, type Green, type Meta, type PathData } from './scene/World'
import { Streets, type Details } from './scene/Streets'

type Data = { meta: Meta; buildings: Building[]; paths: PathData[]; greens: Green[]; details: Details }

function Input({ onMode }: { onMode: (m: 'walk' | 'free') => void }) {
  const { gl } = useThree()
  useEffect(() => attachInput(gl.domElement, onMode), [gl, onMode])
  return null
}

export default function App() {
  const [data, setData] = useState<Data | null>(null)
  const [mode, setMode] = useState<'walk' | 'free'>('walk')
  useEffect(() => {
    const get = (f: string) => fetch(BASE + f).then((r) => r.json())
    Promise.all([get('meta.json'), get('buildings.json'), get('paths.json'), get('greens.json'), get('details.json')]).then(([meta, buildings, paths, greens, details]) =>
      setData({ meta, buildings, paths, greens, details }),
    )
  }, [])

  return (
    <>
      <Canvas shadows camera={{ fov: 60, near: 0.3, far: 3000 }}>
        <Input onMode={setMode} />
        <Sky sunPosition={[120, 200, 80]} />
        <fog attach="fog" args={['#cfe0ee', 350, 1500]} />
        <Sun />
        <Suspense fallback={null}>
          {data && (
            <>
              <Physics>
                <Ground meta={data.meta} />
                <Buildings buildings={data.buildings} />
                <Streets paths={data.paths} details={data.details} buildings={data.buildings} />
                <Player />
              </Physics>
              <Trees greens={data.greens} buildings={data.buildings} paths={data.paths} meta={data.meta} />
              <Labels buildings={data.buildings} />
            </>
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
        <div className="attr">© OpenStreetMap contributors · Imagery © Esri</div>
      </div>
    </>
  )
}
