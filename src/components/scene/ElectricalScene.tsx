import type { electricalGeometry } from '../../calculators/electrical'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import { AnthraciteSteel, PaintWall } from './materials'

type Geo = ReturnType<typeof electricalGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

export function ElectricalScene({ geo, showDimensions, showLayers }: Props) {
  const w = Math.max(2.5, geo.wallWidthM)
  const h = geo.wallHeightM
  const sockY = geo.socketHeightCm / 100
  const swY = geo.switchHeightCm / 100
  const countY = geo.counterHeightCm / 100

  return (
    <group>
      <Ground size={Math.max(10, w * 2)} />
      {showLayers && (
        <>
          <mesh position={[0, h / 2, -0.05]} castShadow receiveShadow>
            <boxGeometry args={[w, h, 0.1]} />
            <PaintWall color="#f0f2f5" />
          </mesh>

          {/* Razvodni ormar */}
          <mesh position={[-w / 2 + 0.35, 1.4, 0.05]} castShadow>
            <boxGeometry args={[0.45, 0.7, 0.16]} />
            <AnthraciteSteel roughness={0.4} />
          </mesh>

          {/* Utičnice 30 cm */}
          {Array.from({ length: Math.min(6, Math.max(1, geo.socketsNormal + geo.socketsIp44)) }, (_, i) => {
            const x = -w / 2 + 0.8 + i * 0.55
            const y = i % 2 === 0 ? sockY : countY
            return (
              <mesh key={`sock-${i}`} position={[x, y, 0.06]} castShadow>
                <boxGeometry args={[0.12, 0.12, 0.04]} />
                <meshStandardMaterial color={i < geo.socketsIp44 ? '#3d7ea6' : '#d4a84b'} />
              </mesh>
            )
          })}

          {/* Prekidači */}
          {Array.from({ length: Math.min(4, Math.max(1, geo.switches)) }, (_, i) => (
            <mesh key={`sw-${i}`} position={[-w / 2 + 1.2 + i * 0.4, swY, 0.06]} castShadow>
              <boxGeometry args={[0.1, 0.1, 0.035]} />
              <meshStandardMaterial color="#5a6570" />
            </mesh>
          ))}

          {/* Rasvjeta na plafonu */}
          {Array.from({ length: Math.min(4, Math.max(1, geo.lights)) }, (_, i) => (
            <mesh key={`lt-${i}`} position={[-w / 3 + i * 0.7, h - 0.08, 0.3]}>
              <cylinderGeometry args={[0.08, 0.08, 0.04, 12]} />
              <meshStandardMaterial color="#f5e6a8" emissive="#f0d878" emissiveIntensity={0.35} />
            </mesh>
          ))}

          {/* Trasa kabla (vizuelna linija) */}
          <mesh position={[0, 1.1, 0.02]}>
            <boxGeometry args={[w * 0.7, 0.015, 0.02]} />
            <meshStandardMaterial color="#2f80ed" />
          </mesh>
        </>
      )}

      <DimensionGuides
        width={w * 100}
        height={h * 100}
        depth={40}
        visible={showDimensions}
        widthLabel="Zid"
        heightLabel="Visina"
        floatLabels={
          showDimensions
            ? [
                {
                  text: `Ormar ${geo.panelModules} mod.`,
                  position: [-w / 2 + 0.35, 1.9, 0.2] as [number, number, number],
                  tone: 'part' as const,
                },
                {
                  text: `Utičnice ${geo.socketHeightCm} cm`,
                  position: [0, sockY + 0.25, 0.2] as [number, number, number],
                  tone: 'part' as const,
                },
                {
                  text: `Prekidači ${geo.switchHeightCm} cm`,
                  position: [0.5, swY + 0.25, 0.2] as [number, number, number],
                  tone: 'part' as const,
                },
              ]
            : []
        }
      />
    </group>
  )
}
