const INSTALL_URL = 'https://majstorplan-3d.web.app'

/**
 * QR kartica za instalaciju PWA na telefon (samo vizuelni / instalacijski pomoćnik).
 */
export function InstallQrCard() {
  return (
    <aside className="install-qr-card" aria-label="Instalacija na telefon">
      <img
        src="/icons/install-qr.png"
        width={120}
        height={120}
        alt="QR kod — skeniraj za MajstorPlan 3D"
        className="install-qr-img"
      />
      <div className="install-qr-copy">
        <strong>Instaliraj na telefon</strong>
        <span>Skeniraj QR ili otvori web app, zatim „Instaliraj” / Dodaj na početni ekran.</span>
        <a className="install-qr-link" href={INSTALL_URL} target="_blank" rel="noreferrer">
          majstorplan-3d.web.app
        </a>
      </div>
    </aside>
  )
}
