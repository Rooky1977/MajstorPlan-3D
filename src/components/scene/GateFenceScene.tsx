import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import type { gateFenceGeometry } from '../../calculators/gateFence'
import { pipeLabel } from '../../calculators/labels'
import { useProjectStore } from '../../store/projectStore'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import { AnthraciteSteel, FrameSteel, MortarFace, WoodSlat } from './materials'

type Geo = ReturnType<typeof gateFenceGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

const S = 0.01

export function GateFenceScene({ geo, showDimensions, showLayers }: Props) {
  const playing = useProjectStore((s) => s.project.animationPlaying)
  const openPct = useProjectStore((s) => s.project.gateOpenPercent)
  const setGateOpenPercent = useProjectStore((s) => s.setGateOpenPercent)
  const layers = useProjectStore((s) => s.project.layers)
  const gate = useProjectStore((s) => s.project.gateFence)
  const leafGroupRefs = useRef<Array<Group | null>>([])
  const slidingRef = useRef<Group>(null)
  const phase = useRef(0)
  const syncAcc = useRef(0)
  const localOpen = useRef(openPct)

  const h = geo.heightCm * S
  const post = geo.postSizeCm * S
  const postT = geo.postThicknessCm * S
  const fp = geo.frameProfileCm * S
  const frameT = Math.max(0.03, geo.frameThicknessCm * S)
  const slatW = geo.slatWidthCm * S
  const slatT = Math.max(0.015, geo.slatThicknessCm * S)
  const gap = geo.slatGapCm * S
  const clearance = geo.clearanceCm * S
  const railLen = Math.max(0.2, geo.railLengthCm * S)
  const opening = Math.max(0.2, geo.openingWidthCm * S)
  const leafW = Math.max(0.2, geo.leafWidthCm * S)
  const metalFill = geo.slatWidthCm <= 3

  const showGate = showLayers && layers.gate
  const showWheels = showLayers && layers.wheelsRail
  const showPosts = showLayers && layers.postsGuides
  const showConcrete = showLayers && layers.concrete
  const showDims = showDimensions && layers.dimensions

  useFrame((_, dt) => {
    if (playing) {
      phase.current += dt * 0.4
      localOpen.current = (Math.sin(phase.current) * 0.5 + 0.5) * 100
      syncAcc.current += dt
      if (syncAcc.current > 0.12) {
        syncAcc.current = 0
        setGateOpenPercent(Math.round(localOpen.current))
      }
    } else {
      localOpen.current = openPct
    }

    const o = localOpen.current / 100

    if (geo.mode === 'sliding') {
      const travel = o * opening
      if (slidingRef.current) {
        slidingRef.current.position.x = -opening / 2 + leafW / 2 + travel
      }
      return
    }

    if (geo.mode === 'fence') {
      leafGroupRefs.current.forEach((g) => {
        if (g) g.rotation.y = 0
      })
      return
    }

    leafGroupRefs.current.forEach((g, i) => {
      if (!g) return
      const dir = i === 0 ? 1 : -1
      g.rotation.y = dir * o * 0.95
    })
  })

  const sideOpening = Math.max(0, (geo.sideEntranceWidthCm || 0) * S)
  const sideLeafW = Math.max(0, (geo.sideEntranceLeafWidthCm || 0) * S)
  const sideGap = Math.max(post * 0.8, (geo.sideEntranceGapCm || 12) * S)

  const posts = useMemo(() => {
    if (geo.mode === 'sliding') {
      const main = [{ x: -opening / 2 - post / 2 }, { x: opening / 2 + post / 2 }]
      if (!geo.sideEntrance || sideOpening <= 0) return main
      const sideStart = opening / 2 + post + sideGap
      return [
        ...main,
        { x: sideStart + post / 2 },
        { x: sideStart + post + sideOpening + post / 2 },
      ]
    }
    const halfW = (geo.widthCm * S) / 2
    const mainCount = Math.max(2, geo.mainPosts ?? geo.posts)
    const main = Array.from({ length: mainCount }, (_, i) => {
      const t = mainCount === 1 ? 0.5 : i / (mainCount - 1)
      return { x: -halfW + post / 2 + t * (geo.widthCm * S - post) }
    })
    if (!geo.sideEntrance || sideOpening <= 0) return main
    const sideStart = halfW + sideGap
    return [
      ...main,
      { x: sideStart + post / 2 },
      { x: sideStart + post + sideOpening + post / 2 },
    ]
  }, [geo, post, opening, sideOpening, sideGap])

  const hingedLeaves = useMemo(() => {
    if (geo.mode === 'sliding') return []
    const openW = geo.openingWidthCm * S
    const mid = geo.mode === 'double' ? geo.midGapCm * S : 0
    const usable = Math.max(0, openW - clearance * 2 - mid)
    const w = geo.mode === 'fence' ? usable + clearance * 2 : usable / Math.max(1, geo.leaves)
    const start = -openW / 2 + (geo.mode === 'fence' ? 0 : clearance)
    return Array.from({ length: geo.leaves }, (_, i) => ({
      x: start + i * (w + mid) + w / 2,
      w,
      hingeX: i === 0 ? -w / 2 : w / 2,
    }))
  }, [geo, clearance])

  function renderFill(leafWidthM: number, slatCount = geo.slatsPerLeaf) {
    const innerW = Math.max(0, leafWidthM - 2 * fp)
    const innerH = Math.max(0.02, h - 2 * fp)
    const count = Math.max(0, slatCount)
    const items: Array<{ x: number; y: number; w: number; hh: number }> = []
    if (geo.slatOrientation === 'vertical') {
      let x = -innerW / 2 + slatW / 2
      for (let s = 0; s < count; s++) {
        items.push({ x, y: h / 2, w: slatW * 0.96, hh: innerH })
        x += slatW + gap
      }
    } else {
      let y = fp + slatW / 2
      for (let s = 0; s < count; s++) {
        items.push({ x: 0, y, w: innerW, hh: slatW * 0.96 })
        y += slatW + gap
      }
    }
    return items.map((s, si) => (
      <mesh key={si} position={[s.x, s.y, 0]} castShadow>
        <boxGeometry args={[Math.max(0.008, s.w), Math.max(0.008, s.hh), slatT]} />
        {metalFill ? <FrameSteel /> : <WoodSlat />}
      </mesh>
    ))
  }

  function renderFrame(leafWidthM: number) {
    return (
      <>
        <mesh position={[0, fp / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[leafWidthM, fp, frameT]} />
          <FrameSteel />
        </mesh>
        <mesh position={[0, h - fp / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[leafWidthM, fp, frameT]} />
          <FrameSteel />
        </mesh>
        <mesh position={[-leafWidthM / 2 + fp / 2, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[fp, h, frameT]} />
          <FrameSteel />
        </mesh>
        <mesh position={[leafWidthM / 2 - fp / 2, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[fp, h, frameT]} />
          <FrameSteel />
        </mesh>
      </>
    )
  }

  const railCenterX = railLen / 2 - opening / 2

  const extras = useMemo(() => {
    if (geo.mode !== 'sliding') return []
    return [
      {
        label: `Šina i beton ~${Math.round(geo.railLengthCm)} cm`,
        from: [railCenterX - railLen / 2, 0.02, 0.48] as [number, number, number],
        to: [railCenterX + railLen / 2, 0.02, 0.48] as [number, number, number],
        color: '#e8c35a',
      },
    ]
  }, [geo.mode, geo.railLengthCm, railCenterX, railLen])

  const floatLabels = useMemo(() => {
    if (!showDims) return []
    const frameTxt = pipeLabel(gate.frameProfileCm, gate.frameThicknessCm, gate.wallThicknessMm)
      .replace(/^Cijev /, '')
    const fillTxt = pipeLabel(
      gate.slatWidthCm,
      gate.slatThicknessCm,
      gate.fillWallThicknessMm || 1.5,
    ).replace(/^Cijev /, '')
    const slatCount = geo.slatsPerLeaf * Math.max(1, geo.leaves)
    const labels = [
      {
        text: `Ram ${frameTxt} / Ispuna ${fillTxt} ${slatCount} kom`,
        position: [0, h * 0.55, 0.22] as [number, number, number],
        tone: 'part' as const,
      },
    ]
    if (showPosts && posts[0]) {
      labels.push({
        text: 'Stub lijevi',
        position: [posts[0].x, h + 0.22, 0] as [number, number, number],
        tone: 'part',
      })
    }
    if (showPosts && posts[1]) {
      labels.push({
        text: 'Stub desni',
        position: [posts[1].x, h + 0.22, 0] as [number, number, number],
        tone: 'part',
      })
    }
    if (geo.mode === 'sliding') {
      if (showWheels) {
        labels.push({
          text: `Točkić na ležaju ${geo.wheelCount} kom`,
          position: [-opening / 2 + leafW * 0.28, 0.22, 0.28] as [number, number, number],
          tone: 'part',
        })
      }
      if (showPosts) {
        labels.push({
          text: 'Gornja vodilica',
          position: [-opening / 2 - post * 0.2, h - 0.02, 0.18] as [number, number, number],
          tone: 'part',
        })
      }
    }
    return labels
  }, [
    showDims,
    showPosts,
    showWheels,
    posts,
    geo,
    gate,
    h,
    opening,
    leafW,
    post,
  ])

  return (
    <group>
      <Ground size={Math.max(14, Math.max(geo.widthCm, geo.railLengthCm, geo.openingWidthCm) * S * 1.35)} />

      {showConcrete && geo.mode === 'sliding' && (
        <mesh position={[railCenterX, 0.04, 0.14]} receiveShadow castShadow>
          <boxGeometry args={[railLen, 0.08, 0.32]} />
          <MortarFace />
        </mesh>
      )}

      {showConcrete &&
        geo.sideEntrance &&
        posts.slice(geo.mainPosts ?? 2).map((sp, i) => (
          <mesh key={`side-foot-${i}`} position={[sp.x, 0.03, 0]} receiveShadow castShadow>
            <boxGeometry args={[Math.max(0.28, post * 3.2), 0.06, Math.max(0.28, postT * 3.2)]} />
            <MortarFace />
          </mesh>
        ))}

      {showWheels && geo.mode === 'sliding' && (
        <mesh position={[railCenterX, 0.095, 0.14]} castShadow>
          <boxGeometry args={[railLen, 0.022, 0.055]} />
          <meshStandardMaterial color="#d4a84b" metalness={0.55} roughness={0.38} />
        </mesh>
      )}

      {showPosts &&
        posts.map((p, i) => (
          <group key={`post-${i}`} position={[p.x, 0, 0]}>
            <mesh position={[0, (h + 0.28) / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[post, h + 0.28, postT]} />
              <AnthraciteSteel roughness={0.42} />
            </mesh>
            <mesh position={[0, h + 0.3, 0]} castShadow>
              <boxGeometry args={[post * 1.15, 0.03, postT * 1.15]} />
              <FrameSteel />
            </mesh>
            {geo.mode === 'sliding' && i === 0 && (
              <mesh position={[post * 0.55, h - 0.06, 0]} castShadow>
                <boxGeometry args={[0.14, 0.09, 0.11]} />
                <AnthraciteSteel roughness={0.35} />
              </mesh>
            )}
          </group>
        ))}

      {showGate && geo.mode === 'sliding' && (
        <group ref={slidingRef} position={[-opening / 2 + leafW / 2, 0, 0]}>
          {renderFrame(leafW)}
          {renderFill(leafW)}
          {showWheels &&
            Array.from({ length: Math.max(1, geo.wheelCount) }, (_, i) => {
              const n = Math.max(1, geo.wheelCount)
              const t = n === 1 ? 0.5 : i / (n - 1)
              const x = -leafW / 2 + 0.25 + t * (leafW - 0.5)
              return (
                <group key={`wheel-${i}`} position={[x, 0.085, 0.14]}>
                  <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.05, 0.05, 0.038, 16]} />
                    <AnthraciteSteel roughness={0.22} />
                  </mesh>
                  <mesh position={[0, 0.055, 0]}>
                    <boxGeometry args={[0.07, 0.035, 0.05]} />
                    <FrameSteel />
                  </mesh>
                </group>
              )
            })}
        </group>
      )}

      {showGate &&
        hingedLeaves.map((leaf, li) => {
          const hingeSide = li === 0 ? -1 : 1
          return (
            <group key={`leaf-anchor-${li}`} position={[leaf.x + leaf.hingeX, 0, 0]}>
              <group
                ref={(el) => {
                  leafGroupRefs.current[li] = el
                }}
                position={[-leaf.hingeX, 0, 0]}
              >
                {renderFrame(leaf.w)}
                {renderFill(leaf.w)}
                {geo.mode !== 'fence' &&
                  [0.22, 0.5, 0.78].map((t, hi) => (
                    <mesh
                      key={`hinge-${li}-${hi}`}
                      position={[hingeSide * (leaf.w / 2 + 0.01), h * t, 0]}
                      castShadow
                    >
                      <boxGeometry args={[0.024, 0.09, frameT * 1.15]} />
                      <AnthraciteSteel roughness={0.32} />
                    </mesh>
                  ))}
              </group>
            </group>
          )
        })}

      {showGate && geo.sideEntrance && sideLeafW > 0 && (
        <group
          position={[
            (geo.mode === 'sliding' ? opening / 2 + post : (geo.widthCm * S) / 2) +
              sideGap +
              post +
              sideOpening / 2,
            0,
            0,
          ]}
        >
          {renderFrame(sideLeafW)}
          {renderFill(sideLeafW, geo.sideEntranceSlats || 0)}
          {[0.22, 0.5, 0.78].map((t, hi) => (
            <mesh
              key={`side-hinge-${hi}`}
              position={[-(sideLeafW / 2 + 0.01), h * t, 0]}
              castShadow
            >
              <boxGeometry args={[0.024, 0.09, frameT * 1.15]} />
              <AnthraciteSteel roughness={0.32} />
            </mesh>
          ))}
        </group>
      )}

      <DimensionGuides
        width={geo.mode === 'sliding' ? geo.openingWidthCm : geo.widthCm}
        height={geo.heightCm}
        depth={Math.max(geo.postThicknessCm, geo.frameThicknessCm)}
        visible={showDims}
        extras={extras}
        floatLabels={floatLabels}
        widthLabel="Otvor kapije"
        heightLabel="Visina kapije"
      />
    </group>
  )
}
