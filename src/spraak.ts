import { useEffect, useRef, useState } from 'react'

// Luisteren met de microfoon (Web Speech API), uit Lijstjes en WoonWerk. Nederlands, één zin per keer.

interface RecognitionResultList {
  length: number
  [index: number]: { length: number; [index: number]: { transcript: string } }
}

interface Recognition {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  continuous: boolean
  onresult: ((event: { results: RecognitionResultList }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  abort(): void
}

type RecognitionConstructor = new () => Recognition

function recognitionConstructor(): RecognitionConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Kan deze browser spraak herkennen? Zo niet, dan is er geen microfoonknop. */
export function spraakMogelijk(): boolean {
  return recognitionConstructor() !== null
}

function foutmeldingen(app: string): Record<string, string> {
  return {
    'not-allowed': `${app} mag de microfoon niet gebruiken. Geef toestemming in Chrome en probeer het opnieuw.`,
    'service-not-allowed': `${app} mag de microfoon niet gebruiken. Geef toestemming in Chrome en probeer het opnieuw.`,
    network: 'Spraakherkenning werkt alleen met internet. Probeer het later opnieuw.',
    'no-speech': 'Ik hoorde niets. Tik op de microfoon en probeer het opnieuw.',
    'audio-capture': 'Er is geen microfoon gevonden.',
  }
}
/**
 * Luisteren met de microfoon. `onHeard` krijgt de mogelijke zinnen (beste eerst),
 * `onError` een foutmelding in gewone taal.
 */
export function useSpraak(
  app: string,
  onHeard: (alternatives: string[]) => void,
  onError: (message: string) => void,
) {
  const [listening, setListening] = useState(false)
  const recognition = useRef<Recognition | null>(null)
  const handlers = useRef({ onHeard, onError })
  useEffect(() => {
    handlers.current = { onHeard, onError }
  })

  useEffect(() => () => recognition.current?.abort(), [])

  function start() {
    const Ctor = recognitionConstructor()
    if (!Ctor || recognition.current) return
    const r = new Ctor()
    r.lang = 'nl-NL'
    r.interimResults = false
    r.maxAlternatives = 3
    r.continuous = false
    r.onresult = (event) => {
      const result = event.results[0]
      const alternatives: string[] = []
      for (let i = 0; result && i < result.length; i++) alternatives.push(result[i].transcript)
      if (alternatives.length > 0) handlers.current.onHeard(alternatives)
    }
    r.onerror = (event) => {
      if (event.error !== 'aborted')
        handlers.current.onError(foutmeldingen(app)[event.error] ?? 'Spraakherkenning lukte niet. Probeer het opnieuw.')
    }
    r.onend = () => {
      recognition.current = null
      setListening(false)
    }
    recognition.current = r
    setListening(true)
    try {
      r.start()
    } catch {
      recognition.current = null
      setListening(false)
      handlers.current.onError('Spraakherkenning lukte niet. Probeer het opnieuw.')
    }
  }

  function stop() {
    recognition.current?.abort()
  }

  return { listening, start, stop }
}
