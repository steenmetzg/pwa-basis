import { CircleOff, Cloud, Download, FolderOpen, Smartphone, Upload, X } from 'lucide-react'
import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import ConfirmDialog from '../ConfirmDialog.js'
import { type AutoBackup, type AutoMelding, type AutoSoort, laatsteTekst } from './autoBackup.js'
import { loadStoredFolder, storeFolder } from './backupmap.js'
import {
  backupNaam,
  canChooseFolder,
  canPickFileInFolder,
  chooseFolder,
  downloadFile,
  ensureWriteAccess,
  isAbortError,
  pickFileInFolder,
  withTimeout,
  writeFileToFolder,
} from './bestanden.js'
import { type BackupConfig, BEWAAR, driveMap } from './config.js'

/** Een gelezen backup: wanneer gemaakt, wat erin zit, en hoe je hem terugzet. */
export interface GelezenBackup {
  gemaakt: Date | null
  inhoud: string
  zetTerug: () => void
}

interface Props {
  c: BackupConfig
  auto: AutoBackup
  /** Leest een backupbestand; gooit een fout met een melding in gewone taal als het geen geldige backup is. */
  lees: (tekst: string) => GelezenBackup
  /** Wat er wordt vervangen, zoals "al je timers en instellingen". */
  vervangt: string
}

/** Zo lang wachten we op de map voordat de backup naar Downloads gaat. */
const MAP_WACHT_MS = 5000

/** Het onderdeel Backup van de instellingen, zoals in Lijstjes (F18 t/m F20, F55 daar). */
export default function BackupInstellingen({ c, auto, lees, vervangt }: Props) {
  const [teLezen, setTeLezen] = useState<(GelezenBackup & { wanneer: string }) | null>(null)
  const [map, setMap] = useState<FileSystemDirectoryHandle | null>(null)
  const [melding, setMelding] = useState<AutoMelding | null>(null)
  const [autoMelding, setAutoMelding] = useState<AutoMelding | null>(null)
  const [autoBezig, setAutoBezig] = useState(false)
  const bestand = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let actief = true
    void loadStoredFolder(c.voorvoegsel).then((m) => {
      if (actief) setMap(m)
    })
    return () => {
      actief = false
    }
  }, [c.voorvoegsel])

  async function kiesMap() {
    try {
      const gekozen = await chooseFolder()
      await storeFolder(c.voorvoegsel, gekozen)
      setMap(gekozen)
      setMelding({ kind: 'ok', text: `Backups worden opgeslagen in de map "${gekozen.name}".` })
    } catch (e) {
      if (!isAbortError(e))
        setMelding({ kind: 'error', text: 'Deze map kan niet worden gebruikt. Kies een andere map.' })
    }
  }

  async function maakBackup() {
    if (auto.staat.soort === 'drive') {
      setMelding({ kind: 'ok', text: 'Backup maken…' })
      setMelding(await auto.nuNaarDrive())
      return
    }
    const nu = new Date()
    const naam = backupNaam(c.bestand, nu)
    const tekst = c.maak(nu)
    if (map) {
      setMelding({ kind: 'ok', text: 'Backup maken…' })
      let gelukt: boolean | null
      try {
        gelukt = await withTimeout(
          (async () => {
            if (!(await ensureWriteAccess(map))) return false
            await writeFileToFolder(map, naam, tekst)
            return true
          })(),
          MAP_WACHT_MS,
        )
      } catch {
        gelukt = false
      }
      if (gelukt) {
        auto.zelfGemaakt(map.name)
        setMelding({ kind: 'ok', text: `Backup van ${c.inhoud()} opgeslagen als ${naam} in de map "${map.name}".` })
        return
      }
      downloadFile(naam, tekst)
      auto.zelfGemaakt('Downloads')
      setMelding({
        kind: 'error',
        text: `Opslaan in de map "${map.name}" lukte niet. De backup van ${c.inhoud()} staat als ${naam} in Downloads. Kies de map opnieuw met Map kiezen.`,
      })
      return
    }
    downloadFile(naam, tekst)
    auto.zelfGemaakt('Downloads')
    setMelding({ kind: 'ok', text: `Backup van ${c.inhoud()} opgeslagen als ${naam} in Downloads.` })
  }

  async function leesBestand(f: File) {
    let gelezen: GelezenBackup
    try {
      gelezen = lees(await f.text())
    } catch (e) {
      setMelding({ kind: 'error', text: (e as Error).message })
      return
    }
    const wanneer = gelezen.gemaakt
      ? ` van ${gelezen.gemaakt.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}`
      : ''
    setMelding(null)
    setTeLezen({ ...gelezen, wanneer })
  }

  async function inlezen() {
    if (!canPickFileInFolder()) {
      bestand.current?.click()
      return
    }
    try {
      await leesBestand(await pickFileInFolder(map, c.app))
    } catch (e) {
      if (!isAbortError(e)) setMelding({ kind: 'error', text: 'Het bestand kan niet worden geopend.' })
    }
  }

  async function kiesAuto(soort: AutoSoort | null) {
    if (autoBezig || (soort ?? undefined) === auto.staat.soort) return
    setAutoBezig(true)
    if (soort) setAutoMelding({ kind: 'ok', text: 'Backup maken…' })
    try {
      setAutoMelding(await auto.kies(soort))
    } finally {
      setAutoBezig(false)
    }
  }

  function bijBestand(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) void leesBestand(f)
  }

  const soort = auto.staat.soort
  // Zonder Client-ID geen Google Drive; staat hij nog aan van vroeger, dan blijft de knop staan om hem uit te zetten.
  const metDrive = !!c.clientId || soort === 'drive'
  const laatste = soort ? laatsteTekst(auto.staat) : null
  const uitleg =
    soort === 'drive'
      ? `Elke dag maakt ${c.app} vanzelf een backup in de map "${driveMap(c)}" in je Google Drive. De laatste ${BEWAAR} backups blijven bewaard.`
      : soort === 'telefoon'
        ? map
          ? `Elke dag maakt ${c.app} vanzelf een backup in de backupmap "${map.name}" (hieronder). Lukt dat niet, dan gaat hij naar Downloads.`
          : `Elke dag maakt ${c.app} vanzelf een backup in Downloads, want er is nog geen backupmap gekozen (hieronder).`
        : `${c.app} maakt geen automatische backup. Je moet zelf een backup maken met Nu backup maken (hieronder). Kies ${metDrive ? 'Google Drive of Telefoon' : 'Telefoon'} om elke dag vanzelf een backup te maken.`
  const mapUitleg = map
    ? soort === 'telefoon'
      ? `Map: ${map.name}. Hier staan je automatische backups en de backups die je zelf maakt.`
      : `Map: ${map.name}. Hier staan de backups die je zelf maakt.`
    : 'Nog geen map gekozen. Backups gaan dan naar Downloads.'

  return (
    <div className="backup">
      <h3 className="backup-kop">Automatische backup</h3>
      <div className={metDrive ? 'modes' : 'modes twee'} role="group" aria-label="Automatische backup">
        {(
          [
            [null, 'Uit', CircleOff],
            ['drive', 'Google Drive', Cloud],
            ['telefoon', 'Telefoon', Smartphone],
          ] as const
        )
          .filter(([s]) => metDrive || s !== 'drive')
          .map(([s, naam, Icoon]) => {
            const gekozen = (soort ?? null) === s
            return (
              <button
                key={naam}
                type="button"
                className={gekozen ? 'mode selected' : 'mode'}
                aria-pressed={gekozen}
                disabled={autoBezig}
                onClick={() => void kiesAuto(s)}
              >
                <Icoon size={20} strokeWidth={1.75} aria-hidden />
                <span>{naam}</span>
              </button>
            )
          })}
      </div>
      <p className="muted auto-uitleg" data-testid="autobackup">
        {uitleg}
        {laatste && ` Laatste backup: ${laatste}.`}
      </p>
      {autoMelding && <Melding m={autoMelding} onSluit={() => setAutoMelding(null)} />}
      {soort !== 'drive' && (
        <>
          <h3 className="backup-kop">Backupmap</h3>
          {canChooseFolder() ? (
            <>
              <p className="muted" data-testid="backupmap">
                {mapUitleg}
              </p>
              <button type="button" className="wide-button" onClick={() => void kiesMap()}>
                <FolderOpen size={20} strokeWidth={1.75} aria-hidden />
                {map ? 'Andere map kiezen' : 'Map kiezen'}
              </button>
            </>
          ) : (
            <p className="muted">
              Deze browser kan geen map onthouden. Backups gaan naar Downloads en bij inlezen kies je zelf het bestand.
            </p>
          )}
        </>
      )}
      <h3 className="backup-kop">Zelf een backup maken of terugzetten</h3>
      <div className="backup-buttons">
        <button type="button" className="wide-button" onClick={() => void maakBackup()}>
          <Download size={20} strokeWidth={1.75} aria-hidden />
          Nu backup maken
        </button>
        <button type="button" className="wide-button" onClick={() => void inlezen()}>
          <Upload size={20} strokeWidth={1.75} aria-hidden />
          Backup inlezen
        </button>
      </div>
      <input
        ref={bestand}
        type="file"
        accept=".json,application/json"
        aria-label="Backupbestand"
        hidden
        onChange={bijBestand}
      />
      {teLezen && (
        <ConfirmDialog
          title="Backup inlezen?"
          text={`Backup${teLezen.wanneer} met ${teLezen.inhoud} inlezen? Dit vervangt ${vervangt}.`}
          confirmLabel="Inlezen"
          onCancel={() => setTeLezen(null)}
          onConfirm={() => {
            teLezen.zetTerug()
            setMelding({ kind: 'ok', text: `Backup ingelezen: ${teLezen.inhoud}.` })
            setTeLezen(null)
          }}
        />
      )}
      {melding && <Melding m={melding} onSluit={() => setMelding(null)} />}
    </div>
  )
}

function Melding({ m, onSluit }: { m: AutoMelding; onSluit: () => void }) {
  return (
    <section className={m.kind === 'error' ? 'voice error setting-melding' : 'voice setting-melding'}>
      <p role="status">{m.text}</p>
      <button type="button" className="voice-close" aria-label="Melding sluiten" onClick={onSluit}>
        <X size={18} strokeWidth={1.75} aria-hidden />
      </button>
    </section>
  )
}
