import { Line, Text } from '@react-three/drei'

interface Props {
  width: number
  height: number
  depth?: number
  visible: boolean
  /** Dodatne kote: npr. širina krila */
  extras?: Array<{
    label: string
    from: [number, number, number]
    to: [number, number, number]
    color?: string
  }>
  unitScale?: number
}

export function DimensionGuides({
  width,
  height,
  depth = 0,
  visible,
  extras = [],
  unitScale = 0.01,
}: Props) {
  if (!visible) return null
  const w = width * unitScale
  const h = height * unitScale
  const d = depth * unitScale
  const y = 0.03

  return (
    <group>
      <Line
        points={[
          [-w / 2, y, d / 2 + 0.18],
          [w / 2, y, d / 2 + 0.18],
        ]}
        color="#e8a04a"
        lineWidth={2}
      />
      <Text
        position={[0, y + 0.06, d / 2 + 0.28]}
        fontSize={0.11}
        color="#e8a04a"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.004}
        outlineColor="#0d1418"
      >
        {`${Math.round(width)} cm`}
      </Text>

      <Line
        points={[
          [-w / 2 - 0.18, 0, d / 2],
          [-w / 2 - 0.18, h, d / 2],
        ]}
        color="#7eb8c9"
        lineWidth={2}
      />
      <Text
        position={[-w / 2 - 0.32, h / 2, d / 2]}
        fontSize={0.11}
        color="#7eb8c9"
        anchorX="center"
        anchorY="middle"
        rotation={[0, 0, Math.PI / 2]}
        outlineWidth={0.004}
        outlineColor="#0d1418"
      >
        {`${Math.round(height)} cm`}
      </Text>

      {depth > 0 && (
        <>
          <Line
            points={[
              [w / 2 + 0.18, y, -d / 2],
              [w / 2 + 0.18, y, d / 2],
            ]}
            color="#9ad0b0"
            lineWidth={2}
          />
          <Text
            position={[w / 2 + 0.32, y + 0.06, 0]}
            fontSize={0.1}
            color="#9ad0b0"
            anchorX="center"
            rotation={[0, Math.PI / 2, 0]}
            outlineWidth={0.004}
            outlineColor="#0d1418"
          >
            {`${Math.round(depth)} cm`}
          </Text>
        </>
      )}

      {extras.map((e) => (
        <group key={e.label}>
          <Line points={[e.from, e.to]} color={e.color ?? '#d7c39a'} lineWidth={1.5} />
          <Text
            position={[
              (e.from[0] + e.to[0]) / 2,
              (e.from[1] + e.to[1]) / 2 + 0.05,
              (e.from[2] + e.to[2]) / 2,
            ]}
            fontSize={0.09}
            color={e.color ?? '#d7c39a'}
            anchorX="center"
            outlineWidth={0.003}
            outlineColor="#0d1418"
          >
            {e.label}
          </Text>
        </group>
      ))}
    </group>
  )
}
