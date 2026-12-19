import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, Center, useGLTF } from "@react-three/drei";
import { NeutralToneMapping } from "three";
import type { Character } from "../types/user";

const models = {
  rabbit: "/models/bunny_3d_2.glb",
  cat: "/models/cat_3d.glb",
};

function CharacterModel({ url }: { url: string }) {
  const { scene } = useGLTF(url);

  return <primitive object={scene} />;
}

export default function CharacterPreview({
  character,
}: {
  character: Character;
}) {
  const modelUrl = models[character];

  return (
    <div className="absolute inset-0">
      <div className="absolute bottom-[10%] left-1/2 h-3 w-[26%] -translate-x-1/2 rounded-[50%] bg-black/10 blur-[2px]" />

      <Canvas
        camera={{ position: [0, 0, 5], fov: 35 }}
        dpr={[1, 1.5]}
        frameloop="demand"
        gl={{
          alpha: true,
          toneMapping: NeutralToneMapping,
          toneMappingExposure: 1.1,
        }}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[-3, 5, 5]} intensity={2.2} />
        <directionalLight position={[3, 2, 4]} intensity={0.8} />

        <Suspense fallback={null}>
          <Bounds key={character} fit clip observe margin={1.3}>
            <Center>
              <CharacterModel url={modelUrl} />
            </Center>
          </Bounds>
        </Suspense>
      </Canvas>
    </div>
  );
}
