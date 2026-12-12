// Automatische backup, uit Lijstjes (F55 daar): elke dag, de eerste keer dat je de app opent (of terugkomt in de app),
// maakt de app vanzelf een backup: in Google Drive, of op de telefoon (de backupmap of Downloads). Een webapp kan niet
// op de achtergrond draaien, dus het gebeurt als de app open is. Heeft Google een nieuw venster nodig (de toegang geldt
// een uur) of moet het bestand naar Downloads, dan wacht de app op je eerste tik.

import { useCallback, useEffect, useRef, useState } from 'react'
import { loadStoredFolder } from './backupmap.js'
import { backupNaam, dateKey, downloadFile, handBackupNaam, withTimeout, writeFileToFolder } from './bestanden.js'
import { type BackupConfig, driveMap } from './config.js'
import { backupNaarDrive, loadDriveToken, stopDrive, vergeetDriveToken, vraagDriveToegang } from './drive.js'
import { GoogleFout, laadGoogle } from './google.js'

export const autoSleutel = (c: Pick<BackupConfig, 'voorvoegsel'>) => `${c.voorvoegsel}autobackup`

export type AutoSoort = 'drive' | 'telefoon'

export interface AutoStaat {
  /** Waar de dagelijkse backup heen gaat; niet gezet: automatische backup staat uit. */
  soort?: AutoSoort
  /** Wanneer de laatste automatische backup is gemaakt (ISO). */
  laatste?: string
  /** Waar die staat: `drive`, `Downloads` of de naam van de backupmap. */
  waar?: string
  /** Het id van de map in Google Drive. */
  map?: string
  /** Vingerafdruk van de inhoud van de laatste automatische backup: is er sindsdien iets veranderd? */
  inhoud?: string
  /** De laatste backup die je zelf maakte (Nu backup maken): wanneer en waar. Telt niet als de dagelijkse backup. */
  zelf?: { tijd: string; waar: string }
}

export type AutoMelding = { kind: 'ok' | 'error'; text: string }

/** Zo lang wachten we op de backupmap (sommige telefoons antwoorden nooit, zie F19). */
const MAP_WACHT_MS = 5000

export function loadAuto(c: Pick<BackupConfig, 'voorvoegsel'>): AutoStaat {
  try {
    const s = JSON.parse(localStorage.getItem(autoSleutel(c)) ?? 'null') as AutoStaat | null
    return s && typeof s === 'object' ? s : {}
  } catch {
    return {}
  }
}

function saveAuto(c: Pick<BackupConfig, 'voorvoegsel'>, s: AutoStaat) {
  try {
    localStorage.setItem(autoSleutel(c), JSON.stringify(s))
  } catch {
    // Opslag niet beschikbaar.
  }
}

/** Een korte vingerafdruk van de inhoud van de backup (gemaakt op tijdstip 0, zodat de tijd niet meetelt). */
export function vingerafdruk(tekst: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0
  for (let i = 0; i < tekst.length; i++) {
    const c = tekst.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193)
    h2 = (Math.imul(h2, 31) + c) | 0
  }
  return `${tekst.length}-${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`
}

/** Moet er nu een automatische backup komen? Hoogstens één per dag, en alleen als er iets veranderd is. */
export function backupNodig(s: AutoStaat, now: Date, inhoud?: string): boolean {
  if (!s.soort) return false
  if (inhoud !== undefined && s.inhoud === inhoud) return false
  if (!s.laatste) return true
  const laatste = new Date(s.laatste)
  return isNaN(laatste.getTime()) || dateKey(laatste) !== dateKey(now)
}

/** "vandaag om 20:15 in Google Drive", "gisteren om 8:05 in Downloads", "7 december om …". */
export function laatsteTekst(s: AutoStaat, now: Date = new Date()): string | null {
  // De nieuwste backup, automatisch of zelf gemaakt.
  const kandidaten = [
    s.laatste ? { tijd: s.laatste, waar: s.waar } : null,
    s.zelf ? { tijd: s.zelf.tijd, waar: s.zelf.waar } : null,
  ].filter((k): k is { tijd: string; waar: string | undefined } => !!k && !isNaN(new Date(k.tijd).getTime()))
  if (kandidaten.length === 0) return null
  const nieuwste = kandidaten.reduce((a, b) => (new Date(b.tijd) >= new Date(a.tijd) ? b : a))
  const d = new Date(nieuwste.tijd)
  const gisteren = new Date(now)
  gisteren.setDate(now.getDate() - 1)
  const dag =
    dateKey(d) === dateKey(now)
      ? 'vandaag'
      : dateKey(d) === dateKey(gisteren)
        ? 'gisteren'
        : d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })
  const tijd = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
  const w = nieuwste.waar
  const waar = w === 'drive' ? 'Google Drive' : w === 'Downloads' ? 'Downloads' : `de map "${w}"`
  return `${dag} om ${tijd} in ${waar}`
}

/**
 * Backup op de telefoon: in de backupmap als de telefoon dat zonder vragen toestaat, anders (alleen bij een tik) in
 * Downloads. Geeft waar hij staat, of `null` als er eerst getikt moet worden.
 */
async function opTelefoon(
  voorvoegsel: string,
  naam: string,
  tekst: string,
  metTik: boolean,
): Promise<string | null> {
  const folder = await loadStoredFolder(voorvoegsel)
  if (folder) {
    const handle = folder as FileSystemDirectoryHandle & {
      queryPermission?: (o: { mode: 'readwrite' }) => Promise<string>
      requestPermission?: (o: { mode: 'readwrite' }) => Promise<string>
    }
    try {
      const gelukt = await withTimeout(
        (async () => {
          let toegang = handle.queryPermission ? await handle.queryPermission({ mode: 'readwrite' }) : 'granted'
          if (toegang !== 'granted' && metTik && handle.requestPermission)
            toegang = await handle.requestPermission({ mode: 'readwrite' })
          if (toegang !== 'granted') return false
          await writeFileToFolder(folder, naam, tekst)
          return true
        })(),
        MAP_WACHT_MS,
      )
      if (gelukt) return folder.name
    } catch {
      // Dan naar Downloads.
    }
  }
  if (!metTik) return null
  downloadFile(naam, tekst)
  return 'Downloads'
}

export interface AutoBackup {
  staat: AutoStaat
  /** Automatische backup aan (`drive`, `telefoon`) of uit (`null`); aanroepen direct bij een tik. Maakt meteen een backup. */
  kies: (soort: AutoSoort | null) => Promise<AutoMelding>
  /** Nu backup maken met Google Drive gekozen: de backup gaat ook naar de map in Drive. Aanroepen direct bij een tik. */
  nuNaarDrive: () => Promise<AutoMelding>
  /** Onthoudt een backup die je zelf maakte (`waar`: `Downloads` of de naam van de map), voor "Laatste backup". */
  zelfGemaakt: (waar: string) => void
}

/** `onMelding`: een melding onderaan, zoals "De dagelijkse backup staat in Downloads". */
export function useAutoBackup(c: BackupConfig, onMelding: (m: AutoMelding) => void): AutoBackup {
  const [staat, setStaat] = useState<AutoStaat>(() => loadAuto(c))
  const actueel = useRef({ c, onMelding, staat })
  useEffect(() => {
    actueel.current = { c, onMelding, staat }
  })
  const bezig = useRef(false)
  /** Bij de volgende tik opnieuw proberen (venster van Google, of Downloads). */
  const wachtOpTik = useRef(false)
  /** Het venster van Google is sinds het openen al eens geprobeerd: niet bij elke tik opnieuw. */
  const geprobeerd = useRef(false)

  const bewaar = useCallback((s: AutoStaat) => {
    saveAuto(actueel.current.c, s)
    actueel.current.staat = s
    setStaat(s)
  }, [])

  const probeer = useCallback(
    async (metTik: boolean) => {
      const s = actueel.current.staat
      const now = new Date()
      const { c } = actueel.current
      const inhoud = vingerafdruk(c.maak(new Date(0)))
      if (bezig.current || !backupNodig(s, now, inhoud)) return
      const naam = backupNaam(c.bestand, now)
      const tekst = c.maak(now)
      bezig.current = true
      try {
        if (s.soort === 'drive') {
          let token = loadDriveToken(c)
          if (!token) {
            if (!metTik) {
              wachtOpTik.current = true
              return
            }
            if (geprobeerd.current) return
            geprobeerd.current = true
            // Direct bij de tik, anders houdt de browser het venster van Google tegen.
            token = await vraagDriveToegang(c, true)
          }
          const map = await backupNaarDrive(c, token, s.map, naam, tekst)
          bewaar({ ...actueel.current.staat, laatste: now.toISOString(), waar: 'drive', map, inhoud })
        } else {
          const waar = await opTelefoon(c.voorvoegsel, naam, tekst, metTik)
          if (!waar) {
            wachtOpTik.current = true
            return
          }
          bewaar({ ...actueel.current.staat, laatste: now.toISOString(), waar, inhoud })
          if (waar === 'Downloads')
            actueel.current.onMelding({ kind: 'ok', text: `De dagelijkse backup staat als ${naam} in Downloads.` })
        }
      } catch (e) {
        const geenToegang = e instanceof GoogleFout && (e.status === 401 || e.status === 403)
        if (geenToegang) vergeetDriveToken(c)
        if (geenToegang && !geprobeerd.current) wachtOpTik.current = true
        else if (metTik || geenToegang)
          actueel.current.onMelding({
            kind: 'error',
            text: `De dagelijkse backup in Google Drive is niet gelukt. ${c.app} probeert het opnieuw als je de app weer opent.`,
          })
        // Anders (geen internet): stil, de volgende keer opnieuw.
      } finally {
        bezig.current = false
      }
    },
    [bewaar],
  )

  // Bij het openen en als je terugkomt in de app.
  useEffect(() => {
    void probeer(false)
    const terug = () => {
      if (document.visibilityState !== 'visible') return
      geprobeerd.current = false
      void probeer(false)
    }
    const tik = () => {
      if (!wachtOpTik.current) return
      wachtOpTik.current = false
      void probeer(true)
    }
    document.addEventListener('visibilitychange', terug)
    window.addEventListener('online', terug)
    document.addEventListener('click', tik, true)
    return () => {
      document.removeEventListener('visibilitychange', terug)
      window.removeEventListener('online', terug)
      document.removeEventListener('click', tik, true)
    }
  }, [probeer])

  // Het script van Google vooraf laden, zodat het venster bij een tik meteen kan openen.
  useEffect(() => {
    if (staat.soort === 'drive' && actueel.current.c.clientId) laadGoogle().catch(() => {})
  }, [staat.soort])

  const kiesEnMaak = useCallback(
    async (soort: AutoSoort | null): Promise<AutoMelding> => {
      const { staat: s, c } = actueel.current
      wachtOpTik.current = false
      if (!soort) {
        if (s.soort === 'drive') stopDrive(c)
        bewaar({ ...s, soort: undefined })
        return { kind: 'ok', text: 'Automatische backup staat uit.' }
      }
      const now = new Date()
      const naam = backupNaam(c.bestand, now)
      const tekst = c.maak(now)
      const inhoud = vingerafdruk(c.maak(new Date(0)))
      if (soort === 'telefoon') {
        if (s.soort === 'drive') stopDrive(c)
        bewaar({ ...s, soort })
        const waar = await opTelefoon(c.voorvoegsel, naam, tekst, true)
        bewaar({ ...actueel.current.staat, laatste: now.toISOString(), waar: waar ?? 'Downloads', inhoud })
        return {
          kind: 'ok',
          text: `Automatische backup staat aan. De eerste backup staat als ${naam} in ${waar === 'Downloads' || !waar ? 'Downloads' : `de map "${waar}"`}.`,
        }
      }
      if (!c.clientId) return { kind: 'error', text: 'Google Drive is in deze versie nog niet ingesteld.' }
      let token = loadDriveToken(c)
      if (!token) {
        try {
          token = await vraagDriveToegang(c, false)
        } catch {
          return { kind: 'error', text: 'Inloggen bij Google is niet gelukt. Probeer het opnieuw.' }
        }
      }
      bewaar({ ...s, soort })
      try {
        const map = await backupNaarDrive(c, token, s.map, naam, tekst)
        bewaar({ ...actueel.current.staat, laatste: now.toISOString(), waar: 'drive', map, inhoud })
        return {
          kind: 'ok',
          text: `Automatische backup staat aan. De eerste backup staat in de map "${driveMap(c)}" in je Google Drive.`,
        }
      } catch (e) {
        if (e instanceof GoogleFout && (e.status === 401 || e.status === 403)) vergeetDriveToken(c)
        return {
          kind: 'error',
          text: `Automatische backup staat aan, maar de eerste backup in Google Drive is niet gelukt. ${c.app} probeert het opnieuw als je de app weer opent.`,
        }
      }
    },
    [bewaar],
  )

  const kies = useCallback(
    async (soort: AutoSoort | null): Promise<AutoMelding> => {
      // Zolang de eerste backup bezig is, maakt terugkomen in de app (bijvoorbeeld als het venster van Google sluit)
      // geen tweede; anders kwamen er twee backupmappen in Drive (Lijstjes bugfix 1.10.2).
      bezig.current = true
      try {
        return await kiesEnMaak(soort)
      } finally {
        bezig.current = false
      }
    },
    [kiesEnMaak],
  )

  const nuNaarDrive = useCallback(async (): Promise<AutoMelding> => {
    const now = new Date()
    const { c } = actueel.current
    const naam = handBackupNaam(c.bestand, now)
    const tekst = c.maak(now)
    try {
      // Direct bij de tik, anders houdt de browser het venster van Google tegen.
      const token = loadDriveToken(c) ?? (await vraagDriveToegang(c, true))
      const map = await backupNaarDrive(c, token, actueel.current.staat.map, naam, tekst)
      bewaar({ ...actueel.current.staat, map, zelf: { tijd: now.toISOString(), waar: 'drive' } })
      return {
        kind: 'ok',
        text: `Backup opgeslagen als ${naam} in de map "${driveMap(c)}" in je Google Drive.`,
      }
    } catch (e) {
      if (e instanceof GoogleFout && (e.status === 401 || e.status === 403)) vergeetDriveToken(c)
      return { kind: 'error', text: 'De backup in Google Drive is niet gelukt. Probeer het opnieuw.' }
    }
  }, [bewaar])

  const zelfGemaakt = useCallback(
    (waar: string) => bewaar({ ...actueel.current.staat, zelf: { tijd: new Date().toISOString(), waar } }),
    [bewaar],
  )

  return { staat, kies, nuNaarDrive, zelfGemaakt }
}
