import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  type ErrorInfo,
  type ReactNode,
  type RefObject,
} from 'react'
import type { Group, PerspectiveCamera } from 'three'
import { useProjectStore, type CameraPreset } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { BathroomScene } from './BathroomScene'
import { ElectricalScene } from './ElectricalScene'
import { GateFenceScene } from './GateFenceScene'
import { FireplaceScene } from './FireplaceScene'
import { PaintingScene } from './PaintingScene'

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { error: string | null }
> {
  state = { error: null as string | null }

  static getDerivedStateFromError(err: Error) {
    return { error: err.message || '3D greška' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[SceneCanvas]', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="scene-error" role="alert">
          <strong>3D prikaz nije uspio.</strong>
          <p>{this.state.error}</p>
          <button type="button" className="btn accent" onClick={() => this.setState({ error: null })}>
            Pokušaj ponovo
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

function modelBounds(geometry: ReturnType<typeof useProjectStore.getState>['geometry']) {
  const S = 0.01
  if (geometry.moduleId === 'gateFence') {
    const w =
      geometry.mode === 'sliding'
        ? Math.max(geometry.widthCm, geometry.railLengthCm) * S
        : geometry.widthCm * S
    const h = geometry.heightCm * S
    const d = Math.max(0.15, geometry.postThicknessCm * S)
    const cx = geometry.mode === 'sliding' ? (geometry.railLengthCm * S) / 4 : 0
    return { cx, cy: h / 2, cz: 0, sx: w, sy: h, sz: d }
  }
  if (geometry.moduleId === 'fireplace') {
    const g = geometry
    const overallW = g.overallWidthCm ?? g.widthCm
    const overallD = g.overallDepthCm ?? g.depthCm
    const slabT = g.includeSlab ? g.slabThicknessCm : 0
    const w = Math.max(overallW, g.widthCm) * S * 1.15
    const h = (g.heightCm + g.chimneyHeightCm * 0.45 + slabT) * S + 0.35
    const d = Math.max(overallD, g.depthCm) * S * 1.1
    return { cx: 0, cy: h / 2, cz: 0, sx: w, sy: h, sz: d }
  }
  if (geometry.moduleId === 'bathroom') {
    const w = geometry.lengthCm * S
    const d = geometry.widthCm * S
    const h = geometry.heightCm * S
    return { cx: 0, cy: h / 2, cz: 0, sx: w, sy: h, sz: d }
  }
  if (geometry.moduleId === 'electrical') {
    const w = geometry.wallWidthM
    const h = geometry.wallHeightM
    return { cx: 0, cy: h / 2, cz: 0, sx: w, sy: h, sz: 1.2 }
  }
  return {
    cx: 0,
    cy: geometry.heightM / 2,
    cz: 0,
    sx: geometry.lengthM,
    sy: geometry.heightM,
    sz: geometry.widthM,
  }
}

function CameraRig() {
  const preset = useProjectStore((s) => s.cameraPreset)
  const geometry = useProjectStore((s) => s.geometry)
  const playing = useProjectStore((s) => s.project.animationPlaying)
  const setAnimationPlaying = useProjectStore((s) => s.setAnimationPlaying)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const controls = useThree((s) => s.controls) as {
    target: { set: (x: number, y: number, z: number) => void; x: number; y: number; z: number }
    update: () => void
    addEventListener?: (type: string, fn: () => void) => void
    removeEventListener?: (type: string, fn: () => void) => void
  } | null
  const angle = useRef(0.7)
  const bounds = useMemo(() => modelBounds(geometry), [geometry])

  useEffect(() => {
    if (playing) return
    const key: CameraPreset = preset === 'reset' ? 'iso' : preset
    const maxDim = Math.max(bounds.sx, bounds.sy, bounds.sz, 1)
    const dist = Math.max(2.4, maxDim * 1.85)
    const { cx, cy, cz } = bounds
    let x = cx
    let y = cy
    let z = cz

    if (key === 'iso') {
      x = cx + dist * 0.72
      y = cy + dist * 0.48
      z = cz + dist * 0.72
      angle.current = Math.atan2(z - cz, x - cx)
    } else if (key === 'front') {
      y = cy
      z = cz + dist * 1.15
      angle.current = Math.PI / 2
    } else if (key === 'side') {
      x = cx + dist * 1.15
      y = cy
      angle.current = 0
    } else if (key === 'wheels') {
      x = cx + dist * 0.35
      y = Math.max(0.35, cy * 0.22)
      z = cz + dist * 0.55
      angle.current = Math.atan2(z - cz, x - cx)
    } else {
      x = cx + 0.01
      y = cy + dist * 1.35
      z = cz + 0.01
    }

    camera.position.set(x, y, z)
    camera.near = 0.05
    camera.far = Math.max(40, dist * 8)
    camera.updateProjectionMatrix()
    if (controls) {
      const lookY = key === 'wheels' ? 0.12 : cy * 0.85
      const lookZ = key === 'wheels' ? 0.12 : cz
      controls.target.set(cx, lookY, lookZ)
      controls.update()
    }
  }, [preset, bounds, camera, controls, playing])

  useEffect(() => {
    if (!controls?.addEventListener) return
    const onStart = () => {
      if (useProjectStore.getState().project.animationPlaying) {
        setAnimationPlaying(false)
      }
    }
    controls.addEventListener('start', onStart)
    return () => controls.removeEventListener?.('start', onStart)
  }, [controls, setAnimationPlaying])

  useFrame((_, dt) => {
    if (!playing || !controls) return
    const maxDim = Math.max(bounds.sx, bounds.sy, bounds.sz, 1)
    const dist = Math.max(2.6, maxDim * 1.9)
    angle.current += dt * 0.28
    const { cx, cy, cz } = bounds
    camera.position.set(
      cx + Math.cos(angle.current) * dist * 0.85,
      cy + dist * 0.42,
      cz + Math.sin(angle.current) * dist * 0.85,
    )
    controls.target.set(cx, cy * 0.85, cz)
    controls.update()
  })

  return (
    <OrbitControls
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={1.1}
      maxDistance={28}
      maxPolarAngle={Math.PI * 0.49}
    />
  )
}

function ResizeFix() {
  const gl = useThree((s) => s.gl)
  const setSize = useThree((s) => s.setSize)

  useEffect(() => {
    const parent = gl.domElement.parentElement
    if (!parent || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const w = Math.max(0, Math.floor(entry.contentRect.width))
      const h = Math.max(0, Math.floor(entry.contentRect.height))
      if (w > 1 && h > 1) setSize(w, h)
    })
    ro.observe(parent)
    return () => ro.disconnect()
  }, [gl, setSize])

  return null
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
      {geometry.moduleId === 'bathroom' && (
        <BathroomScene geo={geometry} showDimensions={showDimensions} showLayers={showLayers} />
      )}
      {geometry.moduleId === 'electrical' && (
        <ElectricalScene geo={geometry} showDimensions={showDimensions} showLayers={showLayers} />
      )}
    </group>
  )
}

export function SceneCanvas({ exportRef }: { exportRef: RefObject<Group | null> }) {
  const theme = useUiStore((s) => s.theme)
  const bg = theme === 'light' ? '#d8dee3' : '#10181e'
  const fogFar = theme === 'light' ? 36 : 32

  return (
    <div className="scene-shell">
      <SceneErrorBoundary>
        <Canvas
          key={theme}
          shadows
          camera={{ position: [3.6, 2.6, 3.6], fov: 42, near: 0.05, far: 80 }}
          dpr={[1, 1.75]}
          gl={{
            antialias: true,
            preserveDrawingBuffer: true,
            powerPreference: 'high-performance',
            alpha: false,
            failIfMajorPerformanceCaveat: false,
            toneMappingExposure: theme === 'light' ? 1.15 : 1.08,
          }}
          style={{ width: '100%', height: '100%', display: 'block' }}
          onCreated={({ gl }) => {
            gl.setClearColor(bg, 1)
          }}
        >
          <color attach="background" args={[bg]} />
          <fog attach="fog" args={[bg, 12, fogFar]} />
          <hemisphereLight
            args={theme === 'light' ? ['#f4f7f9', '#9aa8b0', 0.62] : ['#d7e7ee', '#1b2a33', 0.5]}
          />
          <ambientLight intensity={theme === 'light' ? 0.48 : 0.38} />
          <directionalLight
            castShadow
            position={[6, 10, 5]}
            intensity={theme === 'light' ? 1.15 : 1.4}
            shadow-mapSize={[1024, 1024]}
            shadow-camera-far={40}
            shadow-camera-left={-12}
            shadow-camera-right={12}
            shadow-camera-top={12}
            shadow-camera-bottom={-12}
            shadow-bias={-0.00025}
          />
          <directionalLight
            position={[-5, 4, -3]}
            intensity={0.38}
            color={theme === 'light' ? '#5a8f9c' : '#7eb8c9'}
          />
          <Suspense fallback={null}>
            <SceneContent exportRef={exportRef} />
            <ContactShadows
              opacity={theme === 'light' ? 0.28 : 0.4}
              scale={18}
              blur={2.6}
              far={12}
              frames={1}
              color="#080d10"
            />
          </Suspense>
          <ResizeFix />
          <CameraRig />
        </Canvas>
      </SceneErrorBoundary>
    </div>
  )
}
