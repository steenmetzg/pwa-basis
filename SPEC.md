# Specificatie: pwa-basis

Status: **goedgekeurd door Greco op 12 december 2026**.

## 1. Doel

Eén plek voor de code die Lijstjes, WoonWerk en Timer gemeen hebben, zodat een verbetering of bugfix (zoals de dubbele
backupmap in Drive op 12 december 2026, die twee keer apart is opgelost) één keer gemaakt wordt en elke app hem kan overnemen.

## 2. Werkwijze

- Eigen repo `steenmetzg/pwa-basis`, een TypeScript/React-bibliotheek met eigen tests (Vitest) en `SPEC.md`.
- Elke app haalt een vaste versie binnen: `"pwa-basis": "github:steenmetzg/pwa-basis#v1.0.0"` in `package.json`. Een nieuwe versie overnemen is een bewuste stap per app (versienummer ophogen, tests draaien, eerst in de testversie).
- Wat per app verschilt is een instelling, geen kopie: de app-naam en het voorvoegsel van de opslagsleutels (`lijstjes-`, `woonwerk-`, `timer-`), de naam van de backupmap in Drive, het Google Client-ID, de releaseteksten, de GoatCounter-namen.
- Waarom geen monorepo: GitHub Pages geeft één site per repo; bij één repo veranderen de adressen van Lijstjes en WoonWerk en moeten die opnieuw geïnstalleerd worden.

## 3. Onderdelen (eerste versie)

Samengevoegd uit Lijstjes en WoonWerk, steeds de beste versie van beide, met de tests erbij:

| Onderdeel | Nu in de apps | Opmerking |
|-----------|---------------|-----------|
| Opslagsleutels en testversie | `storageKey.ts` | voorvoegsel per app, `-test-` in de testversie |
| Bevestigingsvraag | `ConfirmDialog.tsx` | gelijk in beide apps |
| Installatievraag en installatie tellen | `installPrompt.ts` | bijna gelijk |
| Melding nieuwe versie, releaseteksten | `NewVersion.tsx`, `newVersion.ts`, `releaseTekst.ts` | teksten blijven in de app, de werking in pwa-basis; nieuw: een tekst per release (x.y) plus een eventuele extra tekst per versie (x.y.z), en onthouden welke teksten je al zag (Timer SPEC F19); Lijstjes en WoonWerk krijgen dit bij het overzetten |
| Backupmap, backup maken en inlezen | `folderStore.ts`, `files.ts`, `backup.ts` | het formaat van de inhoud bepaalt de app |
| Automatische backup en Google Drive | `autoBackup.ts`, `drive.ts` | mapnaam en Client-ID als instelling; zonder Client-ID geen Google Drive: alleen Uit en Telefoon (Timer; op verzoek van Greco, 13 december 2026) |
| Gebruik meten | `meten.ts` | voorvoegsel als instelling |
| Spraakherkenning | `speech.ts` | de basis (luisteren, foutmeldingen, microfoonknop) gedeeld; wat er met de tekst gebeurt (komma's, datums, uren) blijft in de app |
| Knop Microfoon in Instellingen | `Settings.tsx` (deel) | `SpraakInstelling`: tegel met microfoon-icoon, blauw = aan, zoals in Lijstjes en WoonWerk; kopje en uitleg blijven in de app (op verzoek van Greco, 13 december 2026) |
| Basisstijl | `index.css` (deel) | kleuren, knoppen, microfoon, meldingen; de rest blijft per app |

## 4. Volgorde

1. pwa-basis opzetten tijdens de bouw van Timer; Timer is de eerste app die het gebruikt.
2. Daarna Lijstjes overzetten, één onderdeel per versie, via de testversie.
3. Daarna WoonWerk, op dezelfde manier.

Lijstjes en WoonWerk blijven werken zoals nu tot ze zijn overgezet; hun opslag en adressen veranderen niet.
