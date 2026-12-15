/** Proceduralni PBR materijali — bez vanjskih tekstura. */

export function SteelMaterial({ roughness = 0.38 }: { roughness?: number }) {
  return <meshStandardMaterial color="#5c6b75" metalness={0.82} roughness={roughness} />
}

export function DarkSteelMaterial() {
  return <meshStandardMaterial color="#3a4750" metalness={0.75} roughness={0.42} />
}

export function WoodMaterial() {
  return <meshStandardMaterial color="#b8894a" metalness={0.05} roughness={0.72} />
}

export function BrickMaterial() {
  return <meshStandardMaterial color="#8f5a45" metalness={0.02} roughness={0.92} />
}

export function ChamotteMaterial() {
  return <meshStandardMaterial color="#c47a4e" metalness={0.04} roughness={0.88} />
}

export function MortarMaterial() {
  return <meshStandardMaterial color="#b7b0a4" metalness={0} roughness={0.95} />
}

export function PaintWallMaterial({ color = '#e8e2d4' }: { color?: string }) {
  return <meshStandardMaterial color={color} metalness={0} roughness={0.9} />
}

export function SootMaterial() {
  return <meshStandardMaterial color="#1a1210" metalness={0.1} roughness={0.95} />
}
