import { Mic } from 'lucide-react'

interface Props {
  aan: boolean
  onWijzig: (aan: boolean) => void
}

/**
 * De knop Microfoon in Instellingen (onderdeel Spraak): een tegel met microfoon-icoon, blauw als inspreken aan staat.
 * Zelfde vorm als de knoppen van Automatische backup. Het kopje en de uitleg erboven zet de app er zelf bij.
 */
export default function SpraakInstelling({ aan, onWijzig }: Props) {
  return (
    <div className="modes single" role="group" aria-label="Spraak">
      <button
        type="button"
        className={aan ? 'mode selected' : 'mode'}
        aria-pressed={aan}
        onClick={() => onWijzig(!aan)}
      >
        <Mic size={20} strokeWidth={1.75} aria-hidden />
        <span>Microfoon</span>
      </button>
    </div>
  )
}
