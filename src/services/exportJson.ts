import { computeGeometry, computeModuleResult } from '../calculators'
import type { ProjectState } from '../types/project'

export function buildProjectJson(project: ProjectState): string {
  const payload = {
    format: 'majstorplan3d.project',
    version: 1,
    project,
    result: computeModuleResult(project),
    geometry: computeGeometry(project),
    exportedAt: new Date().toISOString(),
  }
  return JSON.stringify(payload, null, 2)
}

export function downloadProjectJson(project: ProjectState): void {
  const blob = new Blob([buildProjectJson(project)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${sanitize(project.name)}.majstorplan.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function parseImportedJson(text: string): ProjectState | null {
  try {
    const data: unknown = JSON.parse(text)
    if (typeof data !== 'object' || data === null) return null
    const obj = data as Record<string, unknown>
    if (obj.project && typeof obj.project === 'object') {
      return obj.project as ProjectState
    }
    if ('moduleId' in obj && 'gateFence' in obj) {
      return obj as unknown as ProjectState
    }
    return null
  } catch {
    return null
  }
}

function sanitize(name: string): string {
  return name.replace(/[^\w\-čćžšđČĆŽŠĐ ]+/gi, '').trim().replace(/\s+/g, '-') || 'projekat'
}
