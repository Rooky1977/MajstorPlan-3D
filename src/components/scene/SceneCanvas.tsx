import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei'
import { Suspense, useEffect, type RefObject } from 'react'
import type { Group } from 'three'
import { useProjectStore, type CameraPreset } from '../../store/projectStore'
import { GateFenceScene } from './GateFenceScene'
import { FireplaceScene } from './FireplaceScene'
import { PaintingScene } from './PaintingScene'

const PRESET_POS: Record<Exclude<CameraPreset, 'reset'>, [number, number, number]> = {
  iso: [3.2, 2.4, 3.2],
  front: [0, 1.6, 4.5],
  side: [4.5, 1.6, 0],
  top: [0.01, 6, 0.01],
}

function CameraRig() {
  const preset = useProjectStore((s) => s.cameraPreset)
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as {
    target: { set: (x: number, y: number, z: number) => void }
    update: () => void
  } | null

  useEffect(() => {
    const key = preset === 'reset' ? 'iso' : preset
    const [x, y, z] = PRESET_POS[key]
    camera.position.set(x, y, z)
    if (controls) {
      controls.target.set(0, 1, 0)
      controls.update()
    }
  }, [preset, camera, controls])

  return (
    <OrbitControls
      makeDefault
      enableDamping
      target={[0, 1, 0]}
      minDistance={1.2}
      maxDistance={18}
    />
  )
}

function SceneContent({ exportRef }: { exportRef: RefObject<Group | null> }) {
  const geometry = useProjectStore((s) => s.geometry)
  const showDimensions = useProjectStore((s) => s.project.showDimensions)
  const showLayers = useProjectStore((s) => s.project.showLayers)

  return (
    <group ref={exportRef}>
      {geometry.moduleId === 'gateFence' && (
        <GateFenceScene
          geo={geometry}
          showDimensions={showDimensions}
          showLayers={showLayers}
        />
      )}
      {geometry.moduleId === 'fireplace' && (
        <FireplaceScene
          geo={geometry}
          showDimensions={showDimensions}
          showLayers={showLayers}
        />
      )}
      {geometry.moduleId === 'painting' && (
        <PaintingScene
          geo={geometry}
          showDimensions={showDimensions}
          showLayers={showLayers}
        />
      )}
    </group>
  )
}

export function SceneCanvas({ exportRef }: { exportRef: RefObject<Group | null> }) {
  return (
    <div className="scene-shell">
      <Canvas shadows camera={{ position: [3.2, 2.4, 3.2], fov: 45 }} dpr={[1, 2]}>
        <color attach="background" args={['#142028']} />
        <ambientLight intensity={0.55} />
        <directionalLight
          castShadow
          position={[5, 8, 4]}
          intensity={1.15}
          shadow-mapSize={[1024, 1024]}
        />
        <Suspense fallback={null}>
          <SceneContent exportRef={exportRef} />
          <ContactShadows opacity={0.35} scale={12} blur={2.5} far={8} />
          <Environment preset="city" />
        </Suspense>
        <CameraRig />
      </Canvas>
    </div>
  )
}
