import { Html, Line, Text } from '@react-three/drei'

type Vec3 = [number, number, number]

interface ExtraDim {
  label: string
  from: Vec3
  to: Vec3
  color?: string
}

export interface FloatLabel {
  text: string
  position: Vec3
  tone?: 'dim' | 'part'
}

interface Props {
  /** Širina u cm (X). */
  width: number
  /** Visina u cm (Y). */
  height: number
  /** Dubina u cm (Z), opcionalno. */
  depth?: number
  visible: boolean
  extras?: ExtraDim[]
  floatLabels?: FloatLabel[]
  unitScale?: number
  /** Vertikalni pomak cijelog seta kota (npr. postolje kamina). */
  yOffset?: number
  /** Centar modela u X/Z. */
  origin?: Vec3
  widthLabel?: string
  heightLabel?: string
}

function DimLine({
  a,
  b,
  label,
  color,
  tick = 0.06,
}: {
  a: Vec3
  b: Vec3
  label: string
  color: string
  tick?: number
}) {
  const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const dz = b[2] - a[2]
  const len = Math.hypot(dx, dy, dz) || 1
  let nx = 0
  let ny = 0
  let nz = 0
  if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > Math.abs(dz)) {
    nx = tick
  } else if (Math.abs(dz) >= Math.abs(dx)) {
    nx = tick
  } else {
    nz = tick
  }
  const t1a: Vec3 = [a[0] - nx, a[1] - ny, a[2] - nz]
  const t1b: Vec3 = [a[0] + nx, a[1] + ny, a[2] + nz]
  const t2a: Vec3 = [b[0] - nx, b[1] - ny, b[2] - nz]
  const t2b: Vec3 = [b[0] + nx, b[1] + ny, b[2] + nz]
  const labelPos: Vec3 = [
    mid[0] + nx * 1.6,
    mid[1] + (Math.abs(dy) / len > 0.5 ? 0 : 0.05),
    mid[2] + nz * 1.6,
  ]

  return (
    <group>
      <Line points={[a, b]} color={color} lineWidth={2} />
      <Line points={[t1a, t1b]} color={color} lineWidth={1.5} />
      <Line points={[t2a, t2b]} color={color} lineWidth={1.5} />
      <Text
        position={labelPos}
        fontSize={0.1}
        color={color}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.005}
        outlineColor="#0a1014"
      >
        {label}
      </Text>
    </group>
  )
}

export function DimensionGuides({
  width,
  height,
  depth = 0,
  visible,
  extras = [],
  floatLabels = [],
  unitScale = 0.01,
  yOffset = 0,
  origin = [0, 0, 0],
  widthLabel,
  heightLabel,
}: Props) {
  if (!visible) return null

  const w = width * unitScale
  const h = height * unitScale
  const d = depth * unitScale
  const ox = origin[0]
  const oy = origin[1] + yOffset
  const oz = origin[2]
  const frontZ = oz + d / 2 + 0.22
  const leftX = ox - w / 2 - 0.22
  const wText = widthLabel
    ? `${widthLabel} · ${Math.round(width)} cm`
    : `${Math.round(width)} cm`
  const hText = heightLabel
    ? `${heightLabel} · ${Math.round(height)} cm`
    : `${Math.round(height)} cm`

  return (
    <group>
      <DimLine
        a={[ox - w / 2, oy + 0.02, frontZ]}
        b={[ox + w / 2, oy + 0.02, frontZ]}
        label={wText}
        color="#e8a04a"
      />
      <Line
        points={[
          [ox - w / 2, oy, oz + d / 2],
          [ox - w / 2, oy + 0.02, frontZ],
        ]}
        color="#e8a04a"
        lineWidth={1}
      />
      <Line
        points={[
          [ox + w / 2, oy, oz + d / 2],
          [ox + w / 2, oy + 0.02, frontZ],
        ]}
        color="#e8a04a"
        lineWidth={1}
      />

      <DimLine
        a={[leftX, oy, oz + d / 2]}
        b={[leftX, oy + h, oz + d / 2]}
        label={hText}
        color="#7eb8c9"
      />
      <Line
        points={[
          [ox - w / 2, oy, oz + d / 2],
          [leftX, oy, oz + d / 2],
        ]}
        color="#7eb8c9"
        lineWidth={1}
      />
      <Line
        points={[
          [ox - w / 2, oy + h, oz + d / 2],
          [leftX, oy + h, oz + d / 2],
        ]}
        color="#7eb8c9"
        lineWidth={1}
      />

      {depth > 0 && (
        <>
          <DimLine
            a={[ox + w / 2 + 0.22, oy + 0.02, oz - d / 2]}
            b={[ox + w / 2 + 0.22, oy + 0.02, oz + d / 2]}
            label={`${Math.round(depth)} cm`}
            color="#9ad0b0"
          />
          <Line
            points={[
              [ox + w / 2, oy, oz - d / 2],
              [ox + w / 2 + 0.22, oy + 0.02, oz - d / 2],
            ]}
            color="#9ad0b0"
            lineWidth={1}
          />
          <Line
            points={[
              [ox + w / 2, oy, oz + d / 2],
              [ox + w / 2 + 0.22, oy + 0.02, oz + d / 2],
            ]}
            color="#9ad0b0"
            lineWidth={1}
          />
        </>
      )}

      {extras.map((e) => (
        <DimLine key={e.label} a={e.from} b={e.to} label={e.label} color={e.color ?? '#d7c39a'} />
      ))}

      {floatLabels.map((f, i) => (
        <Html
          key={`fl-${i}`}
          position={f.position}
          center
          distanceFactor={10}
          style={{ pointerEvents: 'none' }}
        >
          <div className={f.tone === 'part' ? 'part-chip' : 'dim-chip'}>{f.text}</div>
        </Html>
      ))}
    </group>
  )
}
