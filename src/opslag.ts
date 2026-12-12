/**
 * Opslagsleutels per app. Lijstjes, WoonWerk en Timer staan allemaal op steenmetzg.github.io en delen daardoor
 * de opslag van de browser; elke sleutel begint daarom met de naam van de app ("timer-"), en in de testversie
 * met "<app>-test-", zodat de testversie de echte gegevens nooit raakt.
 */
export function sleutelVoorvoegsel(app: string, test: boolean): string {
  return test ? `${app}-test-` : `${app}-`
}

/** Leest een JSON-waarde uit localStorage; bij een fout of niets opgeslagen de standaardwaarde. */
export function leesJson<T>(sleutel: string, standaard: T): T {
  try {
    const tekst = localStorage.getItem(sleutel)
    return tekst === null ? standaard : (JSON.parse(tekst) as T)
  } catch {
    return standaard
  }
}

/** Schrijft een JSON-waarde naar localStorage; geeft false als dat niet lukt (bijv. opslag vol of uit). */
export function schrijfJson(sleutel: string, waarde: unknown): boolean {
  try {
    localStorage.setItem(sleutel, JSON.stringify(waarde))
    return true
  } catch {
    return false
  }
}
