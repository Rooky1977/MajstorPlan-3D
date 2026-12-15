import { useMemo } from 'react'
import type { fireplaceGeometry } from '../../calculators/fireplace'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import {
  BrickMaterial,
  ChamotteMaterial,
  DarkSteelMaterial,
  MortarMaterial,
  SootMaterial,
} from './materials'

type Geo = ReturnType<typeof fireplaceGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

const S = 0.01

export function FireplaceScene({ geo, showDimensions, showLayers }: Props) {
  const w = geo.widthCm * S
  const d = geo.depthCm * S
  const h = geo.heightCm * S
  const fw = geo.fireboxWidthCm * S
  const fh = geo.fireboxHeightCm * S
  const fd = geo.fireboxDepthCm * S
  const chH = geo.chimneyHeightCm * S
  const chO = geo.chimneyOuterCm * S
  const baseH = 0.12

  const courses = useMemo(() => {
    const brickH = 0.065
    const joint = 0.01
    const n = Math.max(3, Math.floor(h / (brickH + joint)))
    return Array.from({ length: Math.min(n, 18) }, (_, i) => i * (brickH + joint) + brickH / 2)
  }, [h])

  return (
    <group>
      <Ground size={Math.max(10, w * 3)} />

      {showLayers && (
        <>
          {/* postolje */}
          <mesh position={[0, baseH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w * 1.08, baseH, d * 1.08]} />
            <MortarMaterial />
          </mesh>

          {/* tijelo */}
          <mesh position={[0, baseH + h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
            <BrickMaterial />
          </mesh>

          {/* vizuelni redovi cigle (prednja fasada) */}
          {courses.map((cy, i) => (
            <mesh
              key={`course-${i}`}
              position={[0, baseH + cy, d / 2 + 0.002]}
              receiveShadow
            >
              <boxGeometry args={[w * 0.98, 0.004, 0.004]} />
              <MortarMaterial />
            </mesh>
          ))}

          {/* ložište */}
          <mesh position={[0, baseH + 0.18 + fh / 2, d / 2 - fd / 2 + 0.01]} castShadow>
            <boxGeometry args={[fw, fh, fd]} />
            <SootMaterial />
          </mesh>

          {/* šamotna zona */}
          <mesh position={[0, baseH + 0.14, d / 2 - fd / 2 + 0.02]}>
            <boxGeometry args={[fw * 0.92, geo.chamotteThicknessCm * S, fd * 0.88]} />
            <ChamotteMaterial />
          </mesh>
          <mesh position={[0, baseH + 0.18 + fh / 2, d / 2 - fd + 0.03]}>
            <boxGeometry args={[fw * 0.9, fh * 0.9, geo.chamotteThicknessCm * S]} />
            <ChamotteMaterial />
          </mesh>

          {/* nadvratnik */}
          <mesh position={[0, baseH + 0.18 + fh + 0.04, d / 2 - 0.02]} castShadow>
            <boxGeometry args={[fw + 0.16, 0.08, 0.1]} />
            <DarkSteelMaterial />
          </mesh>

          {/* dimnjak */}
          <mesh position={[0, baseH + h + chH / 2, -d * 0.15]} castShadow>
            <boxGeometry args={[chO, chH, chO]} />
            <BrickMaterial />
          </mesh>
          <mesh position={[0, baseH + h + chH / 2, -d * 0.15]}>
            <boxGeometry args={[geo.chimneyInnerCm * S, chH * 1.02, geo.chimneyInnerCm * S]} />
            <SootMaterial />
          </mesh>

          {geo.includeHood && (
            <mesh position={[0, baseH + h + 0.12, 0]} castShadow>
              <coneGeometry args={[w * 0.42, 0.28, 4]} />
              <BrickMaterial />
            </mesh>
          )}
        </>
      )}

      <DimensionGuides
        width={geo.widthCm}
        height={geo.heightCm}
        depth={geo.depthCm}
        visible={showDimensions}
      />
    </group>
  )
}
