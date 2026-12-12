/** Wat de backup van een app nodig heeft. */
export interface BackupConfig {
  /** De naam van de app, zoals "Timer". */
  app: string
  /** Voor de bestandsnaam, zoals "timer" (2026-12-12-timer.json). */
  bestand: string
  /** Voorvoegsel van de opslagsleutels, zoals "timer-" of "timer-test-". */
  voorvoegsel: string
  test: boolean
  /** Het Client-ID van Google (webclient met oorsprong https://steenmetzg.github.io); leeg: geen Google Drive. */
  clientId: string
  /** De backup als tekst (JSON) op een moment. */
  maak: (nu: Date) => string
  /** Wat er in de backup zit, zoals "5 timers". */
  inhoud: () => string
}

/** De naam van de map in Google Drive, zoals "Timer backups". */
export function driveMap(c: Pick<BackupConfig, 'app' | 'test'>): string {
  return `${c.app} backups${c.test ? ' (testversie)' : ''}`
}

/** Zoveel backups blijven er in de map in Google Drive staan; oudere gooit de app weg. */
export const BEWAAR = 7
