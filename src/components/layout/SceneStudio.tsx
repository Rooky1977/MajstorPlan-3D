import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { Group } from 'three'
import { SceneCanvas } from '../scene/SceneCanvas'
import { SceneControls } from './SceneControls'
import { useUiStore } from '../../store/uiStore'

interface Props {
  sceneRef: RefObject<Group | null>
  /** Veći prikaz u studio tabu. */
  tall?: boolean
}

export function SceneStudio({ sceneRef, tall = false }: Props) {
  const shellRef = useRef<HTMLDivElement>(null)
  const immersive = useUiStore((s) => s.immersive3d)
  const setImmersive = useUiStore((s) => s.setImmersive3d)
  const [nativeFs, setNativeFs] = useState(false)

  const exitImmersive = useCallback(async () => {
    setImmersive(false)
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen()
      } catch {
        /* ignore */
      }
    }
    setNativeFs(false)
  }, [setImmersive])

  const enterImmersive = useCallback(async () => {
    setImmersive(true)
    const el = shellRef.current
    if (!el) return
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen()
        setNativeFs(true)
      }
    } catch {
      setNativeFs(false)
    }
  }, [setImmersive])

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && immersive) {
        // Native FS zatvoren (Esc) — zadrži overlay ili potpuno izađi
        setNativeFs(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && immersive && !document.fullscreenElement) {
        void exitImmersive()
      }
    }
    document.addEventListener('fullscreenchange', onFsChange)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      window.removeEventListener('keydown', onKey)
    }
  }, [immersive, exitImmersive])

  const overlayMode = immersive && !nativeFs

  return (
    <div
      ref={shellRef}
      className={[
        'scene-studio',
        tall ? 'tall' : '',
        immersive ? 'immersive' : '',
        overlayMode ? 'overlay-fallback' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="scene-studio-stage">
        <SceneCanvas exportRef={sceneRef} />
      </div>

      {!immersive && (
        <div className="scene-studio-bar">
          <SceneControls compact />
          <button type="button" className="btn accent" onClick={() => void enterImmersive()}>
            Ceo ekran
          </button>
        </div>
      )}

      {immersive && (
        <div className="scene-float-bar" role="toolbar" aria-label="Kontrole punog ekrana">
          <SceneControls compact />
          <button type="button" className="btn accent" onClick={() => void exitImmersive()}>
            Izađi iz punog ekrana
          </button>
        </div>
      )}
    </div>
  )
}
