import { Grid } from '@react-three/drei'

export function Ground({ size = 14 }: { size?: number }) {
  const s = Math.max(8, size)
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
        <planeGeometry args={[s * 2.4, s * 2.4]} />
        <meshStandardMaterial color="#121a20" roughness={1} metalness={0} />
      </mesh>
      <Grid
        args={[s, s]}
        cellSize={0.2}
        cellThickness={0.55}
        cellColor="#273842"
        sectionSize={1}
        sectionThickness={1.15}
        sectionColor="#3f5c68"
        fadeDistance={s * 1.15}
        fadeStrength={1.35}
        position={[0, 0.001, 0]}
        infiniteGrid={false}
      />
    </group>
  )
}
