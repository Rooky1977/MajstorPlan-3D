import type { Object3D } from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'

export async function exportSceneGltf(root: Object3D | null, fileName: string): Promise<boolean> {
  if (!root) return false

  const exporter = new GLTFExporter()
  const result = await new Promise<ArrayBuffer | object>((resolve, reject) => {
    exporter.parse(
      root,
      (gltf) => resolve(gltf),
      (err) => reject(err),
      { binary: true },
    )
  })

  const blob =
    result instanceof ArrayBuffer
      ? new Blob([result], { type: 'model/gltf-binary' })
      : new Blob([JSON.stringify(result)], { type: 'model/gltf+json' })

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = result instanceof ArrayBuffer ? `${fileName}.glb` : `${fileName}.gltf`
  a.click()
  URL.revokeObjectURL(url)
  return true
}
