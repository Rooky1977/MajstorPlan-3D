import type { fireplaceGeometry } from '../../calculators/fireplace'
import { DimensionGuides } from './DimensionGuides'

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
  const wallT = Math.max(0.08, (w - fw) / 2)

  return (
    <group>
      {showLayers && (
        <>
          {/* body shell */}
          <mesh position={[0, h / 2, 0]} castShadow>
            <boxGeometry args={[w, h, d]} />
            <meshStandardMaterial color="#8a5a44" roughness={0.9} />
          </mesh>
          {/* firebox cavity (darker inset) */}
          <mesh position={[0, fh / 2 + 0.15, d / 2 - fd / 2 + 0.01]} castShadow>
            <boxGeometry args={[fw, fh, fd]} />
            <meshStandardMaterial color="#1a1210" roughness={1} />
          </mesh>
          {/* chamotte hint */}
          <mesh position={[0, 0.12, d / 2 - fd / 2 + 0.02]}>
            <boxGeometry args={[fw * 0.95, geo.chamotteThicknessCm * S, fd * 0.9]} />
            <meshStandardMaterial color="#b86b45" roughness={0.85} />
          </mesh>
          {/* chimney */}
          <mesh position={[0, h + chH / 2, -d / 4]} castShadow>
            <boxGeometry args={[chO, chH, chO]} />
            <meshStandardMaterial color="#7a4e3a" roughness={0.88} />
          </mesh>
          {/* chimney flue */}
          <mesh position={[0, h + chH / 2, -d / 4]}>
            <boxGeometry args={[geo.chimneyInnerCm * S, chH * 1.01, geo.chimneyInnerCm * S]} />
            <meshStandardMaterial color="#2a1c18" />
          </mesh>
          {geo.includeHood && (
            <mesh position={[0, h + 0.15, 0]} castShadow>
              <coneGeometry args={[w * 0.45, 0.35, 4]} />
              <meshStandardMaterial color="#6e4535" roughness={0.9} />
            </mesh>
          )}
          {/* side thickness markers */}
          <mesh position={[-w / 2 + wallT / 2, h * 0.35, d / 2 - 0.02]}>
            <boxGeometry args={[wallT, h * 0.5, 0.02]} />
            <meshStandardMaterial color="#a0674c" />
          </mesh>
        </>
      )}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[Math.max(5, w * 2), Math.max(5, d * 2)]} />
        <meshStandardMaterial color="#1e2a30" />
      </mesh>

      <DimensionGuides
        width={geo.widthCm}
        height={geo.heightCm + geo.chimneyHeightCm}
        depth={geo.depthCm}
        visible={showDimensions}
      />
    </group>
  )
}
