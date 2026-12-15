import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const mq = window.matchMedia('(display-mode: standalone)').matches
  const ios = 'standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  return mq || ios
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const webkit = /WebKit/.test(ua)
  const chrome = /CriOS|Chrome|Firefox|EdgiOS/.test(ua)
  return iOS && webkit && !chrome
}

/**
 * Banner za instalaciju PWA na telefon / računar (Chrome, Edge, Android; iOS Share → Početni ekran).
 */
export function InstallAppBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [hidden, setHidden] = useState(false)
  const [iosHint, setIosHint] = useState(false)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true)
      return
    }
    const dismissed = sessionStorage.getItem('mp3d-install-dismissed') === '1'
    if (dismissed) setHidden(true)

    const onBip = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setDeferred(null)
    }
    window.addEventListener('beforeinstallprompt', onBip)
    window.addEventListener('appinstalled', onInstalled)
    setIosHint(isIosSafari())
    return () => {
      window.removeEventListener('beforeinstallprompt', onBip)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed || hidden) return null
  if (!deferred && !iosHint) return null

  async function install() {
    if (!deferred) return
    await deferred.prompt()
    const choice = await deferred.userChoice
    setDeferred(null)
    if (choice.outcome === 'accepted') setInstalled(true)
  }

  function dismiss() {
    sessionStorage.setItem('mp3d-install-dismissed', '1')
    setHidden(true)
  }

  return (
    <div className="install-banner" role="region" aria-label="Instalacija aplikacije">
      <div className="install-banner-text">
        <strong>Instaliraj MajstorPlan 3D</strong>
        {iosHint && !deferred ? (
          <span>
            Na iPhone/iPad: Share → <em>Dodaj na početni ekran</em>. Na računaru: Chrome/Edge → ikona
            instalacije u adresnoj traci.
          </span>
        ) : (
          <span>
            Web verzija radi u pregledniku. Skini kao aplikaciju na telefon ili računar — radi i
            offline nakon prvog učitavanja.
          </span>
        )}
      </div>
      <div className="install-banner-actions">
        {deferred ? (
          <button type="button" className="btn accent" onClick={() => void install()}>
            Instaliraj
          </button>
        ) : null}
        <button type="button" className="btn ghost" onClick={dismiss}>
          Kasnije
        </button>
      </div>
    </div>
  )
}
