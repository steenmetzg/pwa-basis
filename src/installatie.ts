import { useEffect, useState } from 'react'
import { isGeinstalleerd, isIos, tel } from './meten.js'

// De installatievraag, zoals Lijstjes F23 en F39: een eigen balk in plaats van de melding van Chrome, met "Niet nu"
// (30 dagen niet meer vragen), en op een iPhone of iPad uitleg hoe het moet.

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export const LATER_DAGEN = 30

// Chrome kan het signaal sturen voordat het scherm klaar is: vang het daarom meteen op.
let wachtend: BeforeInstallPromptEvent | null = null
const luisteraars = new Set<() => void>()
const meld = () => luisteraars.forEach((l) => l())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    wachtend = e as BeforeInstallPromptEvent
    meld()
  })
  window.addEventListener('appinstalled', () => {
    wachtend = null
    meld()
  })
}

const laterSleutel = (voorvoegsel: string) => `${voorvoegsel}installatievraag-later`

/** Tot wanneer de vraag na "Niet nu" wegblijft; `null` als hij niet wegblijft. */
export function vraagWeerVanaf(voorvoegsel: string, nu: Date): Date | null {
  try {
    const raw = localStorage.getItem(laterSleutel(voorvoegsel))
    if (!raw) return null
    const gekozen = Number(raw)
    const tot = new Date(gekozen + LATER_DAGEN * 24 * 60 * 60 * 1000)
    return gekozen <= nu.getTime() && nu < tot ? tot : null
  } catch {
    return null
  }
}

/** Vergeet "Niet nu", zodat de vraag weer verschijnt zodra Chrome de app installeerbaar vindt. */
export function vergeetLater(voorvoegsel: string) {
  try {
    localStorage.removeItem(laterSleutel(voorvoegsel))
  } catch {
    // niets onthouden
  }
  meld()
}

/** Of de installatievraag getoond moet worden, met de acties voor de knoppen. */
export function useInstallatieVraag(voorvoegsel: string) {
  const [event, setEvent] = useState(() => wachtend)
  const [later, setLater] = useState(() => vraagWeerVanaf(voorvoegsel, new Date()) !== null)
  const [ios] = useState(isIos)

  useEffect(() => {
    const bij = () => {
      setEvent(wachtend)
      setLater(vraagWeerVanaf(voorvoegsel, new Date()) !== null)
    }
    luisteraars.add(bij)
    bij()
    return () => {
      luisteraars.delete(bij)
    }
  }, [voorvoegsel])

  function nietNu() {
    try {
      localStorage.setItem(laterSleutel(voorvoegsel), String(Date.now()))
    } catch {
      // de vraag kan dan terugkomen
    }
    setLater(true)
  }

  async function installeer() {
    if (!event) return
    wachtend = null
    setEvent(null)
    await event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'dismissed') nietNu()
    else tel('installatie')
  }

  return {
    toon: (event !== null || ios) && !later && !isGeinstalleerd(),
    ios: ios && event === null,
    installeer,
    nietNu,
  }
}
