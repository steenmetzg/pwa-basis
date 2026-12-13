import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { backupNodig, laatsteTekst, useAutoBackup, vingerafdruk } from './autoBackup'
import BackupInstellingen from './BackupInstellingen'
import { backupNaam, handBackupNaam } from './bestanden'
import { type BackupConfig, driveMap } from './config'

const c: BackupConfig = {
  app: 'Timer',
  bestand: 'timer',
  voorvoegsel: 'timer-',
  test: false,
  clientId: '',
  maak: (nu) => JSON.stringify({ app: 'timer', gemaakt: nu.toISOString(), timers: [1, 2] }),
  inhoud: () => '2 timers',
}

describe('backup', () => {
  it('namen van bestand en map', () => {
    const nu = new Date(2026, 11, 12, 9, 5)
    expect(backupNaam('timer', nu)).toBe('2026-12-12-timer.json')
    expect(handBackupNaam('timer', nu)).toBe('2026-12-12-0905-timer.json')
    expect(driveMap(c)).toBe('Timer backups')
    expect(driveMap({ ...c, test: true })).toBe('Timer backups (testversie)')
  })

  it('hoogstens één automatische backup per dag, en alleen als er iets veranderd is', () => {
    const nu = new Date(2026, 11, 12, 12)
    expect(backupNodig({}, nu)).toBe(false)
    expect(backupNodig({ soort: 'telefoon' }, nu)).toBe(true)
    const v = vingerafdruk('abc')
    expect(backupNodig({ soort: 'telefoon', laatste: new Date(2026, 11, 11).toISOString() }, nu, v)).toBe(true)
    expect(backupNodig({ soort: 'telefoon', laatste: new Date(2026, 11, 12, 8).toISOString() }, nu, v)).toBe(false)
    expect(backupNodig({ soort: 'telefoon', inhoud: v }, nu, v)).toBe(false)
    expect(laatsteTekst({ laatste: new Date(2026, 11, 12, 8, 15).toISOString(), waar: 'drive' }, nu)).toBe(
      'vandaag om 08:15 in Google Drive',
    )
  })

  function Scherm({
    lees,
    cfg = c,
  }: {
    lees: (t: string) => { gemaakt: Date | null; inhoud: string; zetTerug: () => void }
    cfg?: BackupConfig
  }) {
    const auto = useAutoBackup(cfg, () => {})
    return <BackupInstellingen c={cfg} auto={auto} lees={lees} vervangt="al je timers" />
  }

  it('zonder Client-ID alleen Uit en Telefoon, met Client-ID ook Google Drive', () => {
    const lees = () => ({ gemaakt: null, inhoud: '', zetTerug: () => {} })
    const { unmount } = render(<Scherm lees={lees} />)
    const groep = screen.getByRole('group', { name: 'Automatische backup' })
    expect(groep.querySelectorAll('button')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Google Drive' })).not.toBeInTheDocument()
    expect(screen.getByTestId('autobackup')).toHaveTextContent('Kies Telefoon om elke dag')
    unmount()
    render(<Scherm lees={lees} cfg={{ ...c, clientId: 'x.apps.googleusercontent.com' }} />)
    expect(screen.getByRole('button', { name: 'Google Drive' })).toBeInTheDocument()
  })

  it('Nu backup maken zet hem in Downloads; inlezen vraagt eerst', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    const zetTerug = vi.fn()
    render(<Scherm lees={() => ({ gemaakt: new Date(2026, 11, 1), inhoud: '3 timers', zetTerug })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Nu backup maken' }))
    expect(
      await screen.findByText(/Backup van 2 timers opgeslagen als .*-timer\.json in Downloads/),
    ).toBeInTheDocument()
    const bestand = new File(['{}'], 'b.json', { type: 'application/json' })
    fireEvent.change(screen.getByLabelText('Backupbestand'), { target: { files: [bestand] } })
    expect(
      await screen.findByText(/Backup van 1 december 2026 met 3 timers inlezen\? Dit vervangt al je timers\./),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Inlezen' }))
    expect(zetTerug).toHaveBeenCalled()
    expect(screen.getByText('Backup ingelezen: 3 timers.')).toBeInTheDocument()
  })

  it('een verkeerd bestand geeft de melding van de app', async () => {
    render(
      <Scherm
        lees={() => {
          throw new Error('Dit bestand is geen backup van Timer.')
        }}
      />,
    )
    fireEvent.change(screen.getByLabelText('Backupbestand'), { target: { files: [new File(['x'], 'x.json')] } })
    expect(await screen.findByText('Dit bestand is geen backup van Timer.')).toBeInTheDocument()
  })
})
