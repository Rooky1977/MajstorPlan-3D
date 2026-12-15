import { Line, Text } from '@react-three/drei'

interface Props {
  width: number
  height: number
  depth?: number
  visible: boolean
  unitScale?: number
}

/** Dimenzione smjernice u metrima scene (cm → m preko unitScale). */
export function DimensionGuides({
  width,
  height,
  depth = 0,
  visible,
  unitScale = 0.01,
}: Props) {
  if (!visible) return null
  const w = width * unitScale
  const h = height * unitScale
  const d = depth * unitScale
  const y = 0.02

  return (
    <group>
      <Line
        points={[
          [-w / 2, y, d / 2 + 0.15],
          [w / 2, y, d / 2 + 0.15],
        ]}
        color="#c4a35a"
        lineWidth={1.5}
      />
      <Text
        position={[0, y + 0.05, d / 2 + 0.22]}
        fontSize={0.12}
        color="#c4a35a"
        anchorX="center"
        anchorY="middle"
      >
        {`${Math.round(width)} cm`}
      </Text>
      <Line
        points={[
          [-w / 2 - 0.15, 0, 0],
          [-w / 2 - 0.15, h, 0],
        ]}
        color="#7eb8c9"
        lineWidth={1.5}
      />
      <Text
        position={[-w / 2 - 0.28, h / 2, 0]}
        fontSize={0.12}
        color="#7eb8c9"
        anchorX="center"
        anchorY="middle"
        rotation={[0, 0, Math.PI / 2]}
      >
        {`${Math.round(height)} cm`}
      </Text>
    </group>
  )
}
