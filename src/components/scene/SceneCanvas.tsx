import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei'
import { Suspense, useEffect, type RefObject } from 'react'
import type { Group } from 'three'
import { useProjectStore, type CameraPreset } from '../../store/projectStore'
import { GateFenceScene } from './GateFenceScene'
import { FireplaceScene } from './FireplaceScene'
import { PaintingScene } from './PaintingScene'

const PRESET_POS: Record<Exclude<CameraPreset, 'reset'>, [number, number, number]> = {
  iso: [3.6, 2.6, 3.6],
  front: [0, 1.7, 5.2],
  side: [5.2, 1.7, 0],
  top: [0.01, 7.5, 0.01],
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
      controls.target.set(0, 1.05, 0)
      controls.update()
    }
  }, [preset, camera, controls])

  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.08}
      target={[0, 1.05, 0]}
      minDistance={1.2}
      maxDistance={22}
      maxPolarAngle={Math.PI * 0.49}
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
        <GateFenceScene geo={geometry} showDimensions={showDimensions} showLayers={showLayers} />
      )}
      {geometry.moduleId === 'fireplace' && (
        <FireplaceScene geo={geometry} showDimensions={showDimensions} showLayers={showLayers} />
      )}
      {geometry.moduleId === 'painting' && (
        <PaintingScene geo={geometry} showDimensions={showDimensions} showLayers={showLayers} />
      )}
    </group>
  )
}

export function SceneCanvas({ exportRef }: { exportRef: RefObject<Group | null> }) {
  return (
    <div className="scene-shell">
      <Canvas
        shadows
        camera={{ position: [3.6, 2.6, 3.6], fov: 42 }}
        dpr={[1, 2]}
        gl={{ antialias: true, toneMappingExposure: 1.05 }}
      >
        <color attach="background" args={['#10181e']} />
        <fog attach="fog" args={['#10181e', 10, 28]} />
        <hemisphereLight args={['#cfe3ea', '#1b2a33', 0.55]} />
        <ambientLight intensity={0.28} />
        <directionalLight
          castShadow
          position={[6, 9, 5]}
          intensity={1.35}
          shadow-mapSize={[2048, 2048]}
          shadow-camera-far={30}
          shadow-camera-left={-8}
          shadow-camera-right={8}
          shadow-camera-top={8}
          shadow-camera-bottom={-8}
          shadow-bias={-0.0002}
        />
        <directionalLight position={[-4, 3, -2]} intensity={0.35} color="#7eb8c9" />
        <Suspense fallback={null}>
          <SceneContent exportRef={exportRef} />
          <ContactShadows opacity={0.42} scale={16} blur={2.8} far={10} color="#0a1014" />
          <Environment preset="warehouse" />
        </Suspense>
        <CameraRig />
      </Canvas>
    </div>
  )
}
