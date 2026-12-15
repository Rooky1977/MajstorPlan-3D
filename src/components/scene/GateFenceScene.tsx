import { useMemo } from 'react'
import type { gateFenceGeometry } from '../../calculators/gateFence'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import { DarkSteelMaterial, SteelMaterial, WoodMaterial } from './materials'

type Geo = ReturnType<typeof gateFenceGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

const S = 0.01

export function GateFenceScene({ geo, showDimensions, showLayers }: Props) {
  const posts = useMemo(() => {
    const half = (geo.widthCm * S) / 2
    const ps = geo.postSizeCm * S
    const h = geo.heightCm * S
    const count = Math.max(2, geo.posts)
    if (count === 2) {
      return [
        { x: -half + ps / 2, h, ps },
        { x: half - ps / 2, h, ps },
      ]
    }
    const items = []
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1)
      const x = -half + ps / 2 + t * (geo.widthCm * S - ps)
      items.push({ x, h, ps })
    }
    return items
  }, [geo])

  const leaves = useMemo(() => {
    const opening = geo.openingWidthCm * S
    const lw = geo.leafWidthCm * S
    const start = -opening / 2
    const items = []
    for (let i = 0; i < geo.leaves; i++) {
      const x0 = start + i * (lw + geo.midGapCm * S) + lw / 2
      items.push({ x: x0, w: lw })
    }
    return items
  }, [geo])

  const fp = geo.frameProfileCm * S
  const h = geo.heightCm * S
  const slatW = geo.slatWidthCm * S
  const gap = geo.slatGapCm * S
  const depth = Math.max(0.04, geo.slatWidthCm * S * 0.28)

  const extras = useMemo(() => {
    if (!leaves.length) return []
    const leaf = leaves[0]
    return [
      {
        label: `${Math.round(geo.leafWidthCm)} cm krilo`,
        from: [leaf.x - leaf.w / 2, h + 0.12, 0.12] as [number, number, number],
        to: [leaf.x + leaf.w / 2, h + 0.12, 0.12] as [number, number, number],
        color: '#d7c39a',
      },
    ]
  }, [leaves, geo.leafWidthCm, h])

  return (
    <group>
      <Ground size={Math.max(10, geo.widthCm * S * 2.2)} />

      {showLayers &&
        posts.map((p, i) => (
          <group key={`post-${i}`} position={[p.x, 0, 0]}>
            <mesh position={[0, p.h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[p.ps, p.h, p.ps]} />
              <DarkSteelMaterial />
            </mesh>
            {/* kapica stuba */}
            <mesh position={[0, p.h + 0.015, 0]} castShadow>
              <boxGeometry args={[p.ps * 1.15, 0.03, p.ps * 1.15]} />
              <SteelMaterial roughness={0.3} />
            </mesh>
          </group>
        ))}

      {showLayers &&
        leaves.map((leaf, li) => {
          const innerW = leaf.w - 2 * fp
          const slats: number[] = []
          let x = -innerW / 2 + slatW / 2
          for (let s = 0; s < geo.slatsPerLeaf; s++) {
            slats.push(x)
            x += slatW + gap
          }
          return (
            <group key={`leaf-${li}`} position={[leaf.x, 0, 0]}>
              <mesh position={[0, fp / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[leaf.w, fp, depth]} />
                <SteelMaterial />
              </mesh>
              <mesh position={[0, h - fp / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[leaf.w, fp, depth]} />
                <SteelMaterial />
              </mesh>
              <mesh position={[-leaf.w / 2 + fp / 2, h / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[fp, h, depth]} />
                <SteelMaterial />
              </mesh>
              <mesh position={[leaf.w / 2 - fp / 2, h / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[fp, h, depth]} />
                <SteelMaterial />
              </mesh>

              {slats.map((sx, si) => (
                <mesh key={`slat-${li}-${si}`} position={[sx, h / 2, 0]} castShadow>
                  <boxGeometry args={[slatW * 0.92, Math.max(0.02, h - 2 * fp), depth * 0.7]} />
                  <WoodMaterial />
                </mesh>
              ))}

              {geo.mode !== 'fence' &&
                [0.25, 0.5, 0.75].slice(0, 3).map((t, hi) => (
                  <mesh
                    key={`hinge-${li}-${hi}`}
                    position={[li === 0 ? -leaf.w / 2 - 0.01 : leaf.w / 2 + 0.01, h * t, 0]}
                    castShadow
                  >
                    <boxGeometry args={[0.025, 0.08, depth * 1.2]} />
                    <DarkSteelMaterial />
                  </mesh>
                ))}
            </group>
          )
        })}

      <DimensionGuides
        width={geo.widthCm}
        height={geo.heightCm}
        visible={showDimensions}
        extras={extras}
      />
    </group>
  )
}
