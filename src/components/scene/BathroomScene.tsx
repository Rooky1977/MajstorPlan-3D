import type { bathroomGeometry } from '../../calculators/bathroom'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import { FloorBoard, MortarFace, PaintWall } from './materials'

type Geo = ReturnType<typeof bathroomGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

const S = 0.01

function fixtureHeight(id: string): number {
  if (id === 'wet') return 0.42
  if (id === 'wc') return 0.4
  if (id === 'sink') return 0.82
  if (id === 'washer') return 0.85
  if (id === 'boiler') return 0.7
  return 0.5
}

function fixtureColor(id: string): string {
  if (id === 'wet') return '#b8c9d6'
  if (id === 'sink') return '#d7e0e8'
  if (id === 'wc') return '#e8eef3'
  if (id === 'washer') return '#9eb0bf'
  if (id === 'boiler') return '#8fa0ad'
  return '#9eb6c8'
}

export function BathroomScene({ geo, showDimensions, showLayers }: Props) {
  const L = geo.lengthCm * S
  const W = geo.widthCm * S
  const H = geo.heightCm * S
  const wallT = 0.06
  const doorW = Math.max(0.6, geo.doorWidthCm * S)
  const doorX = Math.max(0, Math.min(L - doorW, geo.doorPosCm * S))

  return (
    <group>
      <Ground size={Math.max(10, Math.max(L, W) * 2.2)} />
      {showLayers && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
            <planeGeometry args={[L, W]} />
            <FloorBoard />
          </mesh>
          {/* Zadnji zid */}
          <mesh position={[0, H / 2, -W / 2 + wallT / 2]} castShadow receiveShadow>
            <boxGeometry args={[L, H, wallT]} />
            <PaintWall color="#c5ced8" />
          </mesh>
          {/* Lijevi / desni zid */}
          <mesh position={[-L / 2 + wallT / 2, H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, H, W]} />
            <PaintWall color="#b8c3cf" />
          </mesh>
          <mesh position={[L / 2 - wallT / 2, H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, H, W]} />
            <PaintWall color="#b8c3cf" />
          </mesh>
          {/* Prednji zid s otvorom za vrata */}
          {doorX > 0.02 && (
            <mesh
              position={[-L / 2 + doorX / 2, H / 2, W / 2 - wallT / 2]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[doorX, H, wallT]} />
              <PaintWall color="#c5ced8" />
            </mesh>
          )}
          {L - doorX - doorW > 0.02 && (
            <mesh
              position={[L / 2 - (L - doorX - doorW) / 2, H / 2, W / 2 - wallT / 2]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[L - doorX - doorW, H, wallT]} />
              <PaintWall color="#c5ced8" />
            </mesh>
          )}
          {/* Krilo vrata (otvoreno unutra) */}
          <mesh
            position={[-L / 2 + doorX + 0.02, H * 0.45, W / 2 - doorW / 2 - 0.02]}
            castShadow
          >
            <boxGeometry args={[0.04, H * 0.9, doorW]} />
            <meshStandardMaterial color="#c4a574" roughness={0.65} />
          </mesh>

          {/* Vertikala */}
          <mesh
            position={[-L / 2 + geo.stackPosCm * S, H * 0.45, -W / 2 + 0.08]}
            castShadow
          >
            <cylinderGeometry args={[0.04, 0.04, H * 0.9, 12]} />
            <meshStandardMaterial color="#6b7c8a" metalness={0.4} roughness={0.45} />
          </mesh>

          {geo.fixtures.map((f) => {
            const h = fixtureHeight(f.id)
            return (
              <group
                key={f.id}
                position={[
                  -L / 2 + (f.xCm + f.wCm / 2) * S,
                  h / 2 + 0.02,
                  -W / 2 + (f.yCm + f.dCm / 2) * S,
                ]}
              >
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[f.wCm * S, h, f.dCm * S]} />
                  {f.id === 'wet' ? (
                    <MortarFace />
                  ) : (
                    <meshStandardMaterial color={fixtureColor(f.id)} roughness={0.55} />
                  )}
                </mesh>
                {f.id === 'washer' && (
                  <mesh position={[0, 0.05, 0.02]}>
                    <cylinderGeometry args={[f.wCm * S * 0.28, f.wCm * S * 0.28, 0.04, 16]} />
                    <meshStandardMaterial color="#7a8b99" metalness={0.35} roughness={0.4} />
                  </mesh>
                )}
              </group>
            )
          })}
        </>
      )}

      <DimensionGuides
        width={geo.lengthCm}
        height={geo.heightCm}
        depth={geo.widthCm}
        visible={showDimensions}
        widthLabel="Širina"
        heightLabel="Visina"
        floatLabels={
          showDimensions
            ? geo.fixtures.slice(0, 4).map((f) => ({
                text: f.label,
                position: [
                  -L / 2 + (f.xCm + f.wCm / 2) * S,
                  0.55,
                  -W / 2 + (f.yCm + f.dCm / 2) * S,
                ] as [number, number, number],
                tone: 'part' as const,
              }))
            : []
        }
      />
    </group>
  )
}
