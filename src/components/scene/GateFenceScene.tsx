import { useMemo } from 'react'
import type { gateFenceGeometry } from '../../calculators/gateFence'
import { DimensionGuides } from './DimensionGuides'

type Geo = ReturnType<typeof gateFenceGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

const S = 0.01 // cm → m

export function GateFenceScene({ geo, showDimensions, showLayers }: Props) {
  const posts = useMemo(() => {
    const half = (geo.widthCm * S) / 2
    const ps = geo.postSizeCm * S
    const h = geo.heightCm * S
    return [
      { x: -half + ps / 2, h, ps },
      { x: half - ps / 2, h, ps },
    ]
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

  return (
    <group>
      {showLayers &&
        posts.map((p, i) => (
          <mesh key={`post-${i}`} position={[p.x, p.h / 2, 0]} castShadow>
            <boxGeometry args={[p.ps, p.h, p.ps]} />
            <meshStandardMaterial color="#3d4f5a" metalness={0.35} roughness={0.55} />
          </mesh>
        ))}

      {showLayers &&
        leaves.map((leaf, li) => {
          const innerW = leaf.w - 2 * fp
          const slats = []
          let x = -innerW / 2 + slatW / 2
          for (let s = 0; s < geo.slatsPerLeaf; s++) {
            slats.push(x)
            x += slatW + gap
          }
          return (
            <group key={`leaf-${li}`} position={[leaf.x, 0, 0]}>
              {/* horizontal frames */}
              <mesh position={[0, fp / 2, 0]} castShadow>
                <boxGeometry args={[leaf.w, fp, fp]} />
                <meshStandardMaterial color="#5a6d78" metalness={0.3} roughness={0.5} />
              </mesh>
              <mesh position={[0, h - fp / 2, 0]} castShadow>
                <boxGeometry args={[leaf.w, fp, fp]} />
                <meshStandardMaterial color="#5a6d78" metalness={0.3} roughness={0.5} />
              </mesh>
              {/* vertical frames */}
              <mesh position={[-leaf.w / 2 + fp / 2, h / 2, 0]} castShadow>
                <boxGeometry args={[fp, h, fp]} />
                <meshStandardMaterial color="#5a6d78" metalness={0.3} roughness={0.5} />
              </mesh>
              <mesh position={[leaf.w / 2 - fp / 2, h / 2, 0]} castShadow>
                <boxGeometry args={[fp, h, fp]} />
                <meshStandardMaterial color="#5a6d78" metalness={0.3} roughness={0.5} />
              </mesh>
              {/* slats */}
              {slats.map((sx, si) => (
                <mesh
                  key={`slat-${li}-${si}`}
                  position={[sx, h / 2, 0]}
                  castShadow
                >
                  <boxGeometry args={[slatW, Math.max(0.01, h - 2 * fp), geo.slatWidthCm * S * 0.25]} />
                  <meshStandardMaterial color="#c4a35a" roughness={0.7} metalness={0.05} />
                </mesh>
              ))}
            </group>
          )
        })}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[Math.max(4, geo.widthCm * S * 1.6), 4]} />
        <meshStandardMaterial color="#1e2a30" />
      </mesh>

      <DimensionGuides
        width={geo.widthCm}
        height={geo.heightCm}
        visible={showDimensions}
      />
    </group>
  )
}
