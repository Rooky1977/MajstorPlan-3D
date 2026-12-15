import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

describe('PWA packaging', () => {
  it('ships web manifest with installable icons', () => {
    const manifest = JSON.parse(
      readFileSync(join(process.cwd(), 'public/manifest.webmanifest'), 'utf8'),
    )
    expect(manifest.name).toMatch(/MajstorPlan/)
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBeTruthy()
    expect(manifest.icons?.length).toBeGreaterThanOrEqual(2)
    expect(manifest.icons.some((i: { sizes: string }) => i.sizes === '192x192')).toBe(true)
    expect(manifest.icons.some((i: { sizes: string }) => i.sizes === '512x512')).toBe(true)
  })

  it('registers service worker entry in main', () => {
    const main = readFileSync(join(process.cwd(), 'src/main.tsx'), 'utf8')
    expect(main).toContain("serviceWorker.register('/sw.js')")
  })
})
