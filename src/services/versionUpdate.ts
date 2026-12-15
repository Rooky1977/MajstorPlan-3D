/**
 * Pokupi novu verziju — Service Worker update + hard refresh bez keša.
 */

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'updating'
  | 'reloading'
  | 'offline'
  | 'latest'
  | 'error'

function buildBustUrl(): string {
  const url = new URL(window.location.href)
  url.searchParams.set('v', String(Date.now()))
  return url.toString()
}

async function fetchFreshIndex(): Promise<void> {
  await fetch(`${window.location.pathname}?v=${Date.now()}`, {
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache' },
  })
}

export async function pickUpNewVersion(
  onStatus?: (status: UpdateStatus, message: string) => void,
): Promise<void> {
  const notify = (status: UpdateStatus, message: string) => onStatus?.(status, message)

  if (!navigator.onLine) {
    notify('offline', 'Nema mreže — povežite se i pokušajte ponovo.')
    return
  }

  notify('checking', 'Provjeravam novu verziju…')

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg) {
        notify('updating', 'Ažuriram Service Worker…')
        await reg.update()

        const waiting = reg.waiting
        if (waiting) {
          waiting.postMessage({ type: 'SKIP_WAITING' })
        }

        const ready = new Promise<void>((resolve) => {
          let done = false
          const finish = () => {
            if (done) return
            done = true
            resolve()
          }
          navigator.serviceWorker.addEventListener('controllerchange', () => finish(), {
            once: true,
          })
          window.setTimeout(finish, 1200)
        })
        await ready
      }
    }

    await fetchFreshIndex()
    notify('reloading', 'Učitavam najnoviju verziju…')
    window.location.replace(buildBustUrl())
  } catch {
    notify('error', 'Ažuriranje nije uspjelo. Pokušavam osvježiti stranicu…')
    try {
      window.location.replace(buildBustUrl())
    } catch {
      notify('error', 'Ne mogu osvježiti — ručno pritisnite Ctrl+F5.')
    }
  }
}
