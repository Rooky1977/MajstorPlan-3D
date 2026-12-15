import type { paintingGeometry } from '../../calculators/painting'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import { PaintWallMaterial } from './materials'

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
    <group>
      <Ground size={Math.max(12, Math.max(l, w) * 2.2)} />

      {showLayers && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
            <planeGeometry args={[l, w]} />
            <meshStandardMaterial color="#2a3840" roughness={0.95} />
          </mesh>

          {/* zadnji zid — boja */}
          <mesh position={[0, h / 2, -w / 2]} castShadow receiveShadow>
            <boxGeometry args={[l, h, 0.08]} />
            <PaintWallMaterial color="#e6dfd0" />
          </mesh>
          <mesh position={[-l / 2, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.08, h, w]} />
            <PaintWallMaterial color="#ddd5c4" />
          </mesh>
          <mesh position={[l / 2, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.08, h, w]} />
            <PaintWallMaterial color="#ddd5c4" />
          </mesh>
          {/* prednji zid poluprovidan radi pregleda */}
          <mesh position={[0, h / 2, w / 2]}>
            <boxGeometry args={[l, h, 0.05]} />
            <meshStandardMaterial color="#e6dfd0" transparent opacity={0.28} roughness={0.9} />
          </mesh>

          {geo.paintCeiling && (
            <mesh position={[0, h, 0]} receiveShadow>
              <boxGeometry args={[l, 0.05, w]} />
              <PaintWallMaterial color="#f2eee4" />
            </mesh>
          )}

          {geo.doorCount > 0 && (
            <mesh position={[-l / 2 + 0.05, 1.05, w * 0.2]} castShadow>
              <boxGeometry args={[0.06, 2.1, 0.9]} />
              <meshStandardMaterial color="#3d4f5a" roughness={0.6} />
            </mesh>
          )}

          {Array.from({ length: Math.min(geo.windowCount, 4) }).map((_, i) => (
            <mesh
              key={i}
              position={[-l / 2 + 1.1 + i * 1.15, 1.55, -w / 2 + 0.05]}
              castShadow
            >
              <boxGeometry args={[1.05, 1.05, 0.06]} />
              <meshStandardMaterial color="#7eb8c9" transparent opacity={0.4} metalness={0.2} roughness={0.2} />
            </mesh>
          ))}

          {/* highlight zone farbanja — tanki rubovi */}
          <mesh position={[0, h / 2, -w / 2 + 0.05]}>
            <boxGeometry args={[l * 0.98, h * 0.98, 0.01]} />
            <meshStandardMaterial color="#e8a04a" transparent opacity={0.08} />
          </mesh>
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
