/**
 * Releaseteksten bij de melding "Nieuwe versie geïnstalleerd" (Timer SPEC F19).
 *
 * Een tekst per release (x.y, bijv. "1.2") en eventueel een extra tekst per versie (x.y.z, bijv. "1.2.3").
 * - Heb je de tekst van release 1.2 nog niet gezien, dan krijg je die, met de extra tekst van de geïnstalleerde
 *   versie erbij als die er is.
 * - Heb je hem al gezien, dan krijg je alleen de extra tekst van de geïnstalleerde versie, als die er is.
 * - Sla je releases over (1.1 → 1.3), dan krijg je de teksten van alle releases ertussen, de nieuwste eerst;
 *   extra teksten van tussenliggende versies niet.
 * - Bij een eerste installatie (nog nooit een versie geopend) niets.
 */
export interface ReleaseTeksten {
  /** Tekst per release, sleutel "x.y". */
  releases: Record<string, string>
  /** Extra tekst per versie, sleutel "x.y.z". Niet verplicht. */
  versies?: Record<string, string>
}

export interface ReleaseMelding {
  /** De release, bijv. "1.3". */
  release: string
  /** De tekst van de release, als je die nog niet zag. */
  tekst?: string
  /** De extra tekst van de geïnstalleerde versie, alleen bij de release van die versie. */
  extra?: string
}

type Versie = [number, number, number]

export function leesVersie(versie: string): Versie | null {
  const m = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(versie.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null
}

function vergelijkRelease(a: Versie, b: Versie): number {
  return a[0] - b[0] || a[1] - b[1]
}

function releaseNaam(v: Versie): string {
  return `${v[0]}.${v[1]}`
}

/**
 * Wat er gemeld moet worden bij het openen van `huidig`, als `laatst` de laatst geopende versie was
 * (`null`: nog nooit geopend, dus een eerste installatie). Leeg: geen melding. De nieuwste release eerst.
 */
export function teMelden(huidig: string, laatst: string | null, teksten: ReleaseTeksten): ReleaseMelding[] {
  if (laatst === null || laatst === huidig) return []
  const h = leesVersie(huidig)
  const l = leesVersie(laatst)
  if (!h || !l) return []
  const extra = teksten.versies?.[huidig] || undefined

  if (vergelijkRelease(h, l) <= 0) {
    // Zelfde release (of terug naar een oudere): de releasetekst is al gezien, alleen een nieuwe extra tekst.
    if (vergelijkRelease(h, l) < 0 || !extra) return []
    return [{ release: releaseNaam(h), extra }]
  }

  const meldingen: ReleaseMelding[] = []
  const releases = Object.keys(teksten.releases)
    .map((naam) => ({ naam, v: leesVersie(naam) }))
    .filter((r): r is { naam: string; v: Versie } => r.v !== null)
    .filter((r) => vergelijkRelease(r.v, l) > 0 && vergelijkRelease(r.v, h) <= 0)
    .sort((a, b) => vergelijkRelease(b.v, a.v))
  for (const r of releases) {
    const tekst = teksten.releases[r.naam] || undefined
    const isHuidig = vergelijkRelease(r.v, h) === 0
    if (tekst || (isHuidig && extra)) meldingen.push({ release: releaseNaam(r.v), tekst, extra: isHuidig ? extra : undefined })
  }
  if (extra && !meldingen.some((m) => m.release === releaseNaam(h))) meldingen.unshift({ release: releaseNaam(h), extra })
  return meldingen
}

/**
 * Leest en onthoudt de laatst geopende versie in localStorage. `eerderGebruikt` zegt of de app al gegevens had van
 * voor deze functie (dan is het geen eerste installatie, ook al is er nog geen versie onthouden).
 */
export function nieuweVersieMeldingen(opties: {
  huidig: string
  sleutel: string
  teksten: ReleaseTeksten
  eerderGebruikt?: () => boolean
}): ReleaseMelding[] {
  let laatst: string | null = null
  try {
    laatst = localStorage.getItem(opties.sleutel)
  } catch {
    return []
  }
  if (laatst === null && opties.eerderGebruikt?.()) laatst = '0.0.0'
  return teMelden(opties.huidig, laatst, opties.teksten)
}

export function versieGezien(sleutel: string, huidig: string): void {
  try {
    localStorage.setItem(sleutel, huidig)
  } catch {
    // Geen opslag: dan komt de melding de volgende keer nog eens.
  }
}
