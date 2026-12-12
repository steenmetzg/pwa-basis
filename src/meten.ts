// Gebruik meten: anoniem tellen met GoatCounter, zonder cookies en zonder script van GoatCounter, zoals in Lijstjes
// (F39 daar). Alleen de naam van de telling gaat weg, nooit wat je invult. Alle apps gebruiken het account
// steenmetzg; elke telling begint met de app ("timer-", testversie "timer-test-").

const COUNT_URL = 'https://steenmetzg.goatcounter.com/count'
/** Alleen de app online telt; de tests en de computer van de ontwikkelaar niet. */
const LIVE_HOST = 'steenmetzg.github.io'

export type Telling = 'start-geinstalleerd' | 'start-browser' | 'installatie'

interface Plek {
  hostname: string
}

export interface MetenOpties {
  /** Voor de naam van de telling, bijvoorbeeld "timer". */
  app: string
  /** Voor de titel, bijvoorbeeld "Timer". */
  naam: string
  test: boolean
  /** Voorvoegsel van de opslagsleutels, voor het onthouden van de iOS-installatie. */
  voorvoegsel: string
}

export function magTellen(plek: Plek, online: boolean): boolean {
  return online && plek.hostname === LIVE_HOST
}

export function telUrl(o: MetenOpties, telling: Telling, rnd = Math.random().toString(36).slice(2)): string {
  const titels: Record<Telling, string> = {
    'start-geinstalleerd': `${o.naam} gestart (geïnstalleerd)`,
    'start-browser': `${o.naam} gestart (browser)`,
    installatie: `${o.naam} geïnstalleerd`,
  }
  const params = new URLSearchParams({
    p: `${o.app}-${o.test ? 'test-' : ''}${telling}`,
    t: `${titels[telling]}${o.test ? ' (testversie)' : ''}`,
    e: 'true',
    rnd,
  })
  return `${COUNT_URL}?${params}`
}

function verstuur(url: string) {
  if (navigator.sendBeacon?.(url)) return
  new Image().src = url
}

let opties: MetenOpties | null = null
let plekVoorTest: Plek | null = null
let verstuurVoorTest: ((url: string) => void) | null = null

export function setMetenVoorTest(plek: Plek | null, send: ((url: string) => void) | null) {
  plekVoorTest = plek
  verstuurVoorTest = send
}

/** Telt één keer; geen internet of een fout: dan gebeurt er niets, ook niet later. */
export function tel(telling: Telling) {
  try {
    if (!opties || !magTellen(plekVoorTest ?? window.location, navigator.onLine)) return
    ;(verstuurVoorTest ?? verstuur)(telUrl(opties, telling))
  } catch {
    // Tellen is nooit belangrijker dan de app zelf.
  }
}

export function isGeinstalleerd(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches ?? false
}

/** Of dit een iPhone of iPad is (een iPad doet zich soms voor als Mac, maar heeft een touchscreen). */
export function isIos(): boolean {
  try {
    const nav = window.navigator
    return /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)
  } catch {
    return false
  }
}

/**
 * Eén keer bij het openen van de app: onthoudt de opties en telt de start. Een iPhone of iPad meldt een installatie
 * niet; daar telt de eerste start vanaf het beginscherm als installatie.
 */
export function startMeten(o: MetenOpties) {
  opties = o
  if (!isGeinstalleerd()) return tel('start-browser')
  tel('start-geinstalleerd')
  try {
    const sleutel = `${o.voorvoegsel}installatie-geteld`
    if (!isIos() || localStorage.getItem(sleutel)) return
    localStorage.setItem(sleutel, '1')
  } catch {
    return
  }
  tel('installatie')
}
