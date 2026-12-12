import { useState } from 'react'

interface Props {
  /** De naam van de app, zoals "Timer". */
  app: string
  vraag: { toon: boolean; ios: boolean; installeer: () => void; nietNu: () => void }
}

/** Het Deel-icoon van Safari (vierkantje met pijl omhoog), zoals Lucide `share`. */
function Deel() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="(vierkantje met pijl omhoog)"
    >
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" x2="12" y1="2" y2="15" />
    </svg>
  )
}

/** De balk met de installatievraag (Lijstjes F23). */
export default function InstallatieVraag({ app, vraag }: Props) {
  const [hoe, setHoe] = useState(false)
  if (!vraag.toon) return null
  return (
    <section className="install" aria-label="App installeren">
      {vraag.ios && hoe ? (
        <>
          <p>
            Tik op de Deel-knop <Deel /> (in Safari soms eerst op ⋯) en kies <strong>Zet op beginscherm</strong>.
          </p>
          <button type="button" className="install-now" onClick={vraag.nietNu}>
            Oké
          </button>
        </>
      ) : (
        <>
          <p>{app} als app installeren?</p>
          <button type="button" onClick={vraag.nietNu}>
            Niet nu
          </button>
          <button type="button" className="install-now" onClick={vraag.ios ? () => setHoe(true) : vraag.installeer}>
            {vraag.ios ? 'Hoe?' : 'Installeren'}
          </button>
        </>
      )}
    </section>
  )
}
