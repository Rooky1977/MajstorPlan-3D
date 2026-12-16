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

export function BathroomScene({ geo, showDimensions, showLayers }: Props) {
  const L = geo.lengthCm * S
  const W = geo.widthCm * S
  const H = geo.heightCm * S
  const wallT = 0.06

  return (
    <group>
      <Ground size={Math.max(10, Math.max(L, W) * 2.2)} />
      {showLayers && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
            <planeGeometry args={[L, W]} />
            <FloorBoard />
          </mesh>
          <mesh position={[0, H / 2, -W / 2 + wallT / 2]} castShadow receiveShadow>
            <boxGeometry args={[L, H, wallT]} />
            <PaintWall color="#e8eef5" />
          </mesh>
          <mesh position={[-L / 2 + wallT / 2, H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, H, W]} />
            <PaintWall color="#dce6f0" />
          </mesh>
          <mesh position={[L / 2 - wallT / 2, H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, H, W]} />
            <PaintWall color="#dce6f0" />
          </mesh>
          <mesh position={[0, H / 2, W / 2 - wallT / 2]}>
            <boxGeometry args={[L, H, wallT * 0.5]} />
            <meshStandardMaterial color="#e8eef5" transparent opacity={0.2} />
          </mesh>

          {/* Vertikala */}
          <mesh
            position={[-L / 2 + geo.stackPosCm * S, H * 0.45, -W / 2 + 0.08]}
            castShadow
          >
            <cylinderGeometry args={[0.04, 0.04, H * 0.9, 12]} />
            <meshStandardMaterial color="#6b7c8a" metalness={0.4} roughness={0.45} />
          </mesh>

          {geo.fixtures.map((f) => (
            <mesh
              key={f.id}
              position={[
                -L / 2 + (f.xCm + f.wCm / 2) * S,
                (f.dCm * S) / 2 + 0.02,
                -W / 2 + (f.yCm + f.dCm / 2) * S,
              ]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[f.wCm * S, Math.max(0.35, f.dCm * S * 0.9), f.dCm * S]} />
              {f.id === 'wet' ? <MortarFace /> : <meshStandardMaterial color="#9eb6c8" roughness={0.55} />}
            </mesh>
          ))}
        </>
      )}

      <DimensionGuides
        width={geo.lengthCm}
        height={geo.heightCm}
        depth={geo.widthCm}
        visible={showDimensions}
        widthLabel="Dužina"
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
