import type { paintingGeometry } from '../../calculators/painting'
import { DimensionGuides } from './DimensionGuides'

type Geo = ReturnType<typeof paintingGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

export function PaintingScene({ geo, showDimensions, showLayers }: Props) {
  const l = geo.lengthM
  const w = geo.widthM
  const h = geo.heightM

  return (
    <group position={[0, 0, 0]}>
      {showLayers && (
        <>
          {/* floor */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
            <planeGeometry args={[l, w]} />
            <meshStandardMaterial color="#2c3a42" />
          </mesh>
          {/* walls — open box */}
          <mesh position={[0, h / 2, -w / 2]}>
            <boxGeometry args={[l, h, 0.06]} />
            <meshStandardMaterial color="#d9d2c5" roughness={0.95} />
          </mesh>
          <mesh position={[-l / 2, h / 2, 0]}>
            <boxGeometry args={[0.06, h, w]} />
            <meshStandardMaterial color="#cfc7b8" roughness={0.95} />
          </mesh>
          <mesh position={[l / 2, h / 2, 0]}>
            <boxGeometry args={[0.06, h, w]} />
            <meshStandardMaterial color="#cfc7b8" roughness={0.95} />
          </mesh>
          <mesh position={[0, h / 2, w / 2]}>
            <boxGeometry args={[l, h, 0.06]} />
            <meshStandardMaterial color="#d9d2c5" roughness={0.95} transparent opacity={0.35} />
          </mesh>
          {geo.paintCeiling && (
            <mesh position={[0, h, 0]}>
              <boxGeometry args={[l, 0.04, w]} />
              <meshStandardMaterial color="#ece7dc" roughness={1} />
            </mesh>
          )}
          {/* door opening hint */}
          {geo.doorCount > 0 && (
            <mesh position={[-l / 2 + 0.04, 1.05, w * 0.15]}>
              <boxGeometry args={[0.08, 2.1, 0.9]} />
              <meshStandardMaterial color="#1b2a33" />
            </mesh>
          )}
          {/* windows */}
          {Array.from({ length: Math.min(geo.windowCount, 4) }).map((_, i) => (
            <mesh key={i} position={[(-l / 2 + 1) + i * 1.1, 1.6, -w / 2 + 0.04]}>
              <boxGeometry args={[1.0, 1.0, 0.08]} />
              <meshStandardMaterial color="#7eb8c9" transparent opacity={0.45} />
            </mesh>
          ))}
        </>
      )}

      <DimensionGuides
        width={l * 100}
        height={h * 100}
        depth={w * 100}
        visible={showDimensions}
        unitScale={0.01}
      />
    </group>
  )
}
