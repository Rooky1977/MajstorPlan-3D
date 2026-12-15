import type { paintingGeometry } from '../../calculators/painting'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import { FloorBoard, PaintCeiling, PaintWall } from './materials'

type Geo = ReturnType<typeof paintingGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

export function PaintingScene({ geo, showDimensions, showLayers }: Props) {
  const l = Math.max(1.5, geo.lengthM)
  const w = Math.max(1.5, geo.widthM)
  const h = Math.max(2.0, geo.heightM)
  const wallT = 0.07

  return (
    <group>
      <Ground size={Math.max(12, Math.max(l, w) * 2.4)} />

      {showLayers && (
        <>
          {/* pod */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
            <planeGeometry args={[l, w]} />
            <FloorBoard />
          </mesh>
          {/* podne daske — vizuelni smjer */}
          {Array.from({ length: Math.min(12, Math.floor(l / 0.4)) }, (_, i) => {
            const x = -l / 2 + 0.2 + i * 0.4
            return (
              <mesh key={`plank-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, 0]}>
                <planeGeometry args={[0.02, w * 0.96]} />
                <meshStandardMaterial color="#2a353c" roughness={1} />
              </mesh>
            )
          })}

          {/* zadnji zid */}
          <mesh position={[0, h / 2, -w / 2 + wallT / 2]} castShadow receiveShadow>
            <boxGeometry args={[l, h, wallT]} />
            <PaintWall color="#e8e1d1" />
          </mesh>
          {/* lijevi / desni zid */}
          <mesh position={[-l / 2 + wallT / 2, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, h, w]} />
            <PaintWall color="#ddd4c2" />
          </mesh>
          <mesh position={[l / 2 - wallT / 2, h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, h, w]} />
            <PaintWall color="#ddd4c2" />
          </mesh>
          {/* prednji zid — poluprovidan radi pregleda */}
          <mesh position={[0, h / 2, w / 2 - wallT / 2]}>
            <boxGeometry args={[l, h, wallT * 0.7]} />
            <meshStandardMaterial color="#e8e1d1" transparent opacity={0.22} roughness={0.9} />
          </mesh>

          {geo.paintCeiling && (
            <mesh position={[0, h - 0.02, 0]} receiveShadow>
              <boxGeometry args={[l - 0.02, 0.04, w - 0.02]} />
              <PaintCeiling />
            </mesh>
          )}

          {/* lajsna podnožja */}
          <mesh position={[0, 0.06, -w / 2 + wallT + 0.01]}>
            <boxGeometry args={[l * 0.98, 0.08, 0.02]} />
            <meshStandardMaterial color="#c9bda8" roughness={0.85} />
          </mesh>

          {geo.doorCount > 0 && (
            <mesh position={[-l / 2 + wallT + 0.01, 1.05, w * 0.18]} castShadow>
              <boxGeometry args={[0.05, 2.1, 0.9]} />
              <meshStandardMaterial color="#445560" roughness={0.55} />
            </mesh>
          )}

          {Array.from({ length: Math.min(geo.windowCount, 3) }).map((_, i) => (
            <mesh
              key={`win-${i}`}
              position={[-l / 2 + 1.15 + i * 1.2, Math.min(h * 0.58, 1.55), -w / 2 + wallT + 0.01]}
              castShadow
            >
              <boxGeometry args={[1.0, 1.0, 0.05]} />
              <meshStandardMaterial
                color="#8ec4d4"
                transparent
                opacity={0.45}
                metalness={0.25}
                roughness={0.2}
              />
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
