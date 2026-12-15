import { useMemo } from 'react'
import type { fireplaceGeometry } from '../../calculators/fireplace'
import { DimensionGuides } from './DimensionGuides'
import { Ground } from './Ground'
import {
  AnthraciteSteel,
  BrickFace,
  ChamotteFace,
  MortarFace,
  SootFace,
} from './materials'

type Geo = ReturnType<typeof fireplaceGeometry>

interface Props {
  geo: Geo
  showDimensions: boolean
  showLayers: boolean
}

const S = 0.01

function BrickCourses({
  width,
  height,
  z,
  y0,
}: {
  width: number
  height: number
  z: number
  y0: number
}) {
  const brickH = 0.065
  const joint = 0.008
  const pitch = brickH + joint
  const rows = Math.max(2, Math.min(28, Math.floor(height / pitch)))
  const brickW = 0.22

  const cells = useMemo(() => {
    const cols = Math.max(2, Math.floor(width / (brickW + joint)))
    const list: Array<{ x: number; y: number; w: number; shade: number }> = []
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (brickW / 2)
      for (let c = 0; c < cols; c++) {
        const bw = Math.min(brickW, width - offset - c * (brickW + joint) - 0.01)
        if (bw < 0.05) continue
        list.push({
          x: -width / 2 + offset + c * (brickW + joint) + bw / 2,
          y: y0 + r * pitch + brickH / 2,
          w: bw,
          shade: (r + c) % 4,
        })
      }
    }
    return list
  }, [rows, width, y0, pitch, brickH, brickW, joint])

  return (
    <group>
      {cells.map((c, i) => (
        <mesh key={i} position={[c.x, c.y, z]} castShadow receiveShadow>
          <boxGeometry args={[c.w, brickH * 0.92, 0.018]} />
          <BrickFace shade={c.shade} />
        </mesh>
      ))}
      {Array.from({ length: rows + 1 }, (_, i) => (
        <mesh key={`j-${i}`} position={[0, y0 + i * pitch, z + 0.001]}>
          <boxGeometry args={[width * 0.98, 0.004, 0.006]} />
          <MortarFace />
        </mesh>
      ))}
    </group>
  )
}

export function FireplaceScene({ geo, showDimensions, showLayers }: Props) {
  const w = geo.widthCm * S
  const d = geo.depthCm * S
  const h = geo.heightCm * S
  const fw = Math.min(geo.fireboxWidthCm * S, w * 0.85)
  const fh = Math.min(geo.fireboxHeightCm * S, h * 0.55)
  const fd = Math.min(geo.fireboxDepthCm * S, d * 0.85)
  const wallT = Math.max(0.08, (w - fw) / 2)
  const chH = Math.max(0.45, geo.chimneyHeightCm * S * 0.5)
  const chO = geo.chimneyOuterCm * S
  const chI = Math.min(geo.chimneyInnerCm * S, chO * 0.55)

  const slabT = geo.includeSlab ? Math.max(0.08, geo.slabThicknessCm * S) : 0.06
  const slabL = geo.includeSlab ? geo.slabLengthCm * S : Math.max(w, geo.overallWidthCm * S) * 1.08
  const slabW = geo.includeSlab ? geo.slabWidthCm * S : d * 1.12
  const tableW = geo.sideTable ? geo.sideTableWidthCm * S : 0
  const tableH = geo.sideTable ? Math.max(0.7, geo.sideTableHeightCm * S) : 0
  const overallW = w + tableW
  const bodyCx = tableW > 0 ? -tableW / 2 : 0
  const tableCx = w / 2 + tableW / 2 + bodyCx
  const woodNicheH = 0.18
  const fireSill = slabT + woodNicheH + 0.04
  const cheekW = Math.max(0.06, (w - fw) / 2)
  const hoodLift = geo.includeHood ? 0.24 : 0.02
  const chimY0 = slabT + h + hoodLift

  return (
    <group>
      <Ground size={Math.max(12, Math.max(slabL, slabW, overallW, d) * 3.2)} />

      {showLayers && (
        <>
          {/* Donja betonska ploča — sve ostalo sjedi na njoj */}
          <mesh position={[0, slabT / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[slabL, slabT, slabW]} />
            <MortarFace />
          </mesh>

          <group position={[bodyCx, 0, 0]}>
            {/* niša za drva */}
            <mesh position={[0, slabT + woodNicheH / 2, d / 2 - 0.09]} castShadow>
              <boxGeometry args={[fw * 0.9, woodNicheH, 0.18]} />
              <SootFace />
            </mesh>
            <mesh position={[0, slabT + 0.025, d / 2 - 0.02]} castShadow>
              <boxGeometry args={[fw * 0.82, 0.02, 0.1]} />
              <AnthraciteSteel roughness={0.48} />
            </mesh>

            {/* bočni zidovi */}
            <mesh position={[-w / 2 + wallT / 2, slabT + h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[wallT, h, d]} />
              <BrickFace shade={1} />
            </mesh>
            <mesh position={[w / 2 - wallT / 2, slabT + h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[wallT, h, d]} />
              <BrickFace shade={2} />
            </mesh>

            {/* zadnji zid */}
            <mesh position={[0, slabT + h / 2, -d / 2 + 0.07]} castShadow receiveShadow>
              <boxGeometry args={[Math.max(0.2, w - 0.04), h, 0.14]} />
              <BrickFace shade={0} />
            </mesh>

            {/* prednji obrazi */}
            <mesh position={[-fw / 2 - cheekW / 2, fireSill + fh / 2, d / 2 - 0.045]} castShadow>
              <boxGeometry args={[cheekW, fh + 0.1, 0.09]} />
              <BrickFace shade={3} />
            </mesh>
            <mesh position={[fw / 2 + cheekW / 2, fireSill + fh / 2, d / 2 - 0.045]} castShadow>
              <boxGeometry args={[cheekW, fh + 0.1, 0.09]} />
              <BrickFace shade={0} />
            </mesh>

            {/* pojas iznad otvora */}
            <mesh
              position={[0, (fireSill + fh + slabT + h) / 2, d / 2 - 0.045]}
              castShadow
              receiveShadow
            >
              <boxGeometry
                args={[w - 0.02, Math.max(0.14, slabT + h - (fireSill + fh)), 0.09]}
              />
              <BrickFace shade={2} />
            </mesh>

            {/* šamot */}
            <mesh position={[0, fireSill + 0.012, d / 2 - fd / 2]} receiveShadow>
              <boxGeometry args={[fw * 0.98, Math.max(0.03, geo.chamotteThicknessCm * S), fd * 0.95]} />
              <ChamotteFace />
            </mesh>
            <mesh position={[-fw / 2 + 0.025, fireSill + fh / 2, d / 2 - fd / 2]} castShadow>
              <boxGeometry args={[Math.max(0.03, geo.chamotteThicknessCm * S), fh * 0.95, fd * 0.9]} />
              <ChamotteFace />
            </mesh>
            <mesh position={[fw / 2 - 0.025, fireSill + fh / 2, d / 2 - fd / 2]} castShadow>
              <boxGeometry args={[Math.max(0.03, geo.chamotteThicknessCm * S), fh * 0.95, fd * 0.9]} />
              <ChamotteFace />
            </mesh>
            <mesh position={[0, fireSill + fh / 2, d / 2 - fd + 0.035]} castShadow>
              <boxGeometry args={[fw * 0.9, fh * 0.9, Math.max(0.03, geo.chamotteThicknessCm * S)]} />
              <ChamotteFace />
            </mesh>
            <mesh position={[0, fireSill + fh / 2, d / 2 - fd / 2 + 0.02]}>
              <boxGeometry args={[fw * 0.82, fh * 0.82, fd * 0.65]} />
              <SootFace />
            </mesh>

            {/* nadvratnik */}
            <mesh position={[0, fireSill + fh + 0.05, d / 2 - 0.02]} castShadow>
              <boxGeometry args={[fw + 0.2, 0.1, 0.14]} />
              <AnthraciteSteel roughness={0.38} />
            </mesh>

            {/* ražanj nosači */}
            {geo.lambSpit && (
              <>
                <mesh position={[-fw / 2 + 0.04, fireSill + fh * 0.55, d / 2 - 0.08]} castShadow>
                  <boxGeometry args={[0.04, 0.35, 0.04]} />
                  <AnthraciteSteel roughness={0.32} />
                </mesh>
                <mesh position={[fw / 2 - 0.04, fireSill + fh * 0.55, d / 2 - 0.08]} castShadow>
                  <boxGeometry args={[0.04, 0.35, 0.04]} />
                  <AnthraciteSteel roughness={0.32} />
                </mesh>
                <mesh position={[0, fireSill + fh * 0.62, d / 2 - 0.08]} castShadow>
                  <boxGeometry args={[fw * 0.88, 0.025, 0.025]} />
                  <AnthraciteSteel roughness={0.28} />
                </mesh>
                <mesh position={[0, fireSill + 0.06, d / 2 - fd * 0.35]} castShadow>
                  <boxGeometry args={[fw * 0.75, 0.02, fd * 0.45]} />
                  <AnthraciteSteel roughness={0.4} />
                </mesh>
              </>
            )}

            <BrickCourses width={w * 0.98} height={h * 0.92} z={d / 2 + 0.003} y0={slabT + 0.02} />

            {geo.includeHood && (
              <mesh position={[0, slabT + h + 0.11, -d * 0.06]} castShadow>
                <cylinderGeometry args={[chO * 0.52, w * 0.36, 0.24, 4]} />
                <BrickFace shade={0} />
              </mesh>
            )}

            {/* Dimnjak — spojen na tijelo */}
            <mesh position={[0, chimY0 + chH / 2, -d * 0.12]} castShadow>
              <boxGeometry args={[chO, chH, chO]} />
              <BrickFace shade={2} />
            </mesh>
            <mesh position={[0, chimY0 + chH / 2, -d * 0.12]}>
              <boxGeometry args={[chI, chH * 1.02, chI]} />
              <SootFace />
            </mesh>
            <mesh position={[0, chimY0 + chH + 0.03, -d * 0.12]} castShadow>
              <boxGeometry args={[chO * 1.12, 0.055, chO * 1.12]} />
              <MortarFace />
            </mesh>
          </group>

          {/* Bočni stolić — na istoj ploči, uz tijelo */}
          {geo.sideTable && tableW > 0 && (
            <group position={[tableCx, 0, 0]}>
              <mesh position={[0, slabT + tableH / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[tableW * 0.92, tableH - 0.06, d * 0.72]} />
                <BrickFace shade={1} />
              </mesh>
              <mesh position={[0, slabT + tableH, 0]} castShadow receiveShadow>
                <boxGeometry args={[tableW, 0.05, d * 0.92]} />
                <AnthraciteSteel roughness={0.5} />
              </mesh>
            </group>
          )}
        </>
      )}

      <DimensionGuides
        width={geo.overallWidthCm}
        height={geo.heightCm + (geo.includeSlab ? geo.slabThicknessCm : 0)}
        depth={geo.overallDepthCm}
        visible={showDimensions}
        yOffset={0}
        origin={[0, 0, 0]}
        widthLabel="Sklop"
        heightLabel="Visina"
      />
    </group>
  )
}
