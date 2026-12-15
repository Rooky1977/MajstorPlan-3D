import { Grid } from '@react-three/drei'

export function Ground({ size = 14 }: { size?: number }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
        <planeGeometry args={[size * 2, size * 2]} />
        <meshStandardMaterial color="#152229" roughness={1} metalness={0} />
      </mesh>
      <Grid
        args={[size, size]}
        cellSize={0.25}
        cellThickness={0.6}
        cellColor="#2a3d48"
        sectionSize={1}
        sectionThickness={1.1}
        sectionColor="#3d5a66"
        fadeDistance={size * 1.1}
        fadeStrength={1.2}
        position={[0, 0.002, 0]}
        infiniteGrid={false}
      />
    </group>
  )
}
