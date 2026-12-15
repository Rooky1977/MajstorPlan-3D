import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import type { gateFenceGeometry } from '../../calculators/gateFence'
import { useProjectStore } from '../../store/projectStore'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import { AnthraciteSteel, FrameSteel, WoodSlat } from './materials'

type Geo = ReturnType<typeof gateFenceGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

const S = 0.01

export function GateFenceScene({ geo, showDimensions, showLayers }: Props) {
  const playing = useProjectStore((s) => s.project.animationPlaying)
  const leafGroupRefs = useRef<Array<Group | null>>([])
  const anim = useRef(0)

  const h = geo.heightCm * S
  const post = geo.postSizeCm * S
  const postT = geo.postThicknessCm * S
  const fp = geo.frameProfileCm * S
  const frameT = Math.max(0.03, geo.frameThicknessCm * S)
  const slatW = geo.slatWidthCm * S
  const slatT = Math.max(0.015, geo.slatThicknessCm * S)
  const gap = geo.slatGapCm * S
  const clearance = geo.clearanceCm * S

  const posts = useMemo(() => {
    const halfW = (geo.widthCm * S) / 2
    const count = Math.max(2, geo.posts)
    return Array.from({ length: count }, (_, i) => {
      const t = count === 1 ? 0.5 : i / (count - 1)
      return { x: -halfW + post / 2 + t * (geo.widthCm * S - post) }
    })
  }, [geo, post])

  const leaves = useMemo(() => {
    const opening = geo.openingWidthCm * S
    const mid = geo.mode === 'double' ? geo.midGapCm * S : 0
    const usable = Math.max(0, opening - clearance * 2 - mid)
    const leafW = geo.mode === 'fence' ? usable + clearance * 2 : usable / Math.max(1, geo.leaves)
    const start = -opening / 2 + (geo.mode === 'fence' ? 0 : clearance)
    return Array.from({ length: geo.leaves }, (_, i) => {
      const x0 = start + i * (leafW + mid) + leafW / 2
      return { x: x0, w: leafW, hingeX: i === 0 ? -leafW / 2 : leafW / 2 }
    })
  }, [geo, clearance])

  useFrame((_, dt) => {
    if (!playing || geo.mode === 'fence') {
      leafGroupRefs.current.forEach((g) => {
        if (g) g.rotation.y = 0
      })
      return
    }
    anim.current += dt
    const open = (Math.sin(anim.current * 0.7) * 0.5 + 0.5) * 0.85
    leafGroupRefs.current.forEach((g, i) => {
      if (!g) return
      const dir = i === 0 ? 1 : -1
      g.rotation.y = dir * open
    })
  })

  const extras = useMemo(() => {
    if (!leaves.length) return []
    const leaf = leaves[0]
    return [
      {
        label: `${Math.round(leaf.w / S)} cm krilo`,
        from: [leaf.x - leaf.w / 2, h + 0.16, frameT / 2 + 0.1] as [number, number, number],
        to: [leaf.x + leaf.w / 2, h + 0.16, frameT / 2 + 0.1] as [number, number, number],
        color: '#d7c39a',
      },
    ]
  }, [leaves, h, frameT])

  return (
    <group>
      <Ground size={Math.max(10, geo.widthCm * S * 2.4)} />

      {showLayers &&
        posts.map((p, i) => (
          <group key={`post-${i}`} position={[p.x, 0, 0]}>
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[post, h, postT]} />
              <AnthraciteSteel roughness={0.42} />
            </mesh>
            <mesh position={[0, h + 0.012, 0]} castShadow>
              <boxGeometry args={[post * 1.18, 0.024, postT * 1.18]} />
              <AnthraciteSteel roughness={0.28} />
            </mesh>
            <mesh position={[0, h + 0.028, 0]} castShadow>
              <boxGeometry args={[post * 0.85, 0.012, postT * 0.85]} />
              <FrameSteel />
            </mesh>
          </group>
        ))}

      {showLayers &&
        leaves.map((leaf, li) => {
          const innerW = Math.max(0, leaf.w - 2 * fp)
          const innerH = Math.max(0.02, h - 2 * fp)
          const slats: Array<{ x: number; y: number; w: number; hh: number }> = []
          if (geo.slatOrientation === 'vertical') {
            let x = -innerW / 2 + slatW / 2
            for (let s = 0; s < geo.slatsPerLeaf; s++) {
              slats.push({ x, y: h / 2, w: slatW * 0.96, hh: innerH })
              x += slatW + gap
            }
          } else {
            let y = fp + slatW / 2
            for (let s = 0; s < geo.slatsPerLeaf; s++) {
              slats.push({ x: 0, y, w: innerW, hh: slatW * 0.96 })
              y += slatW + gap
            }
          }

          const hingeSide = li === 0 ? -1 : 1
          return (
            <group key={`leaf-anchor-${li}`} position={[leaf.x + leaf.hingeX, 0, 0]}>
              <group
                ref={(el) => {
                  leafGroupRefs.current[li] = el
                }}
                position={[-leaf.hingeX, 0, 0]}
              >
                <mesh position={[0, fp / 2, 0]} castShadow receiveShadow>
                  <boxGeometry args={[leaf.w, fp, frameT]} />
                  <FrameSteel />
                </mesh>
                <mesh position={[0, h - fp / 2, 0]} castShadow receiveShadow>
                  <boxGeometry args={[leaf.w, fp, frameT]} />
                  <FrameSteel />
                </mesh>
                <mesh position={[-leaf.w / 2 + fp / 2, h / 2, 0]} castShadow receiveShadow>
                  <boxGeometry args={[fp, h, frameT]} />
                  <FrameSteel />
                </mesh>
                <mesh position={[leaf.w / 2 - fp / 2, h / 2, 0]} castShadow receiveShadow>
                  <boxGeometry args={[fp, h, frameT]} />
                  <FrameSteel />
                </mesh>

                {slats.map((s, si) => (
                  <mesh key={`slat-${li}-${si}`} position={[s.x, s.y, 0]} castShadow>
                    <boxGeometry args={[Math.max(0.008, s.w), Math.max(0.008, s.hh), slatT]} />
                    <WoodSlat />
                  </mesh>
                ))}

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

      <DimensionGuides
        width={geo.widthCm}
        height={geo.heightCm}
        depth={Math.max(geo.postThicknessCm, geo.frameThicknessCm)}
        visible={showDimensions}
        extras={extras}
      />
    </group>
  )
}
