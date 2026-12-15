/** Proceduralni PBR materijali za 3D skicu. */

export function AnthraciteSteel({ roughness = 0.4 }: { roughness?: number }) {
  return (
    <meshStandardMaterial
      color="#2f3840"
      metalness={0.88}
      roughness={roughness}
      envMapIntensity={1.1}
    />
  )
}

export function FrameSteel() {
  return (
    <meshStandardMaterial
      color="#3d4852"
      metalness={0.78}
      roughness={0.36}
      envMapIntensity={1}
    />
  )
}

export function WoodSlat() {
  return (
    <meshStandardMaterial
      color="#a8733a"
      metalness={0.04}
      roughness={0.78}
      envMapIntensity={0.35}
    />
  )
}

export function BrickFace({ shade = 0 }: { shade?: number }) {
  const colors = ['#8a5340', '#7e4b3a', '#945c46', '#82503c']
  return (
    <meshStandardMaterial
      color={colors[((shade % colors.length) + colors.length) % colors.length]}
      metalness={0.02}
      roughness={0.94}
    />
  )
}

export function ChamotteFace() {
  return <meshStandardMaterial color="#b86b45" metalness={0.05} roughness={0.9} />
}

export function MortarFace() {
  return <meshStandardMaterial color="#b9b2a6" metalness={0} roughness={0.97} />
}

export function SootFace() {
  return <meshStandardMaterial color="#16110f" metalness={0.08} roughness={0.96} />
}

export function PaintWall({ color = '#e6dfd0' }: { color?: string }) {
  return <meshStandardMaterial color={color} metalness={0} roughness={0.88} />
}

export function PaintCeiling() {
  return <meshStandardMaterial color="#f4f0e6" metalness={0} roughness={0.92} />
}

export function FloorBoard() {
  return <meshStandardMaterial color="#3a4650" metalness={0.05} roughness={0.85} />
}

/** Alias-i radi kompatibilnosti sa starijim importima u scenama. */
export const DarkSteelMaterial = AnthraciteSteel
export const SteelMaterial = FrameSteel
export const WoodMaterial = WoodSlat
export const BrickMaterial = () => <BrickFace />
export const ChamotteMaterial = ChamotteFace
export const MortarMaterial = MortarFace
export const SootMaterial = SootFace
export const PaintWallMaterial = PaintWall
