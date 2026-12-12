import { afterEach, describe, expect, it } from 'vitest'
import { magTellen, setMetenVoorTest, startMeten, telUrl } from './meten'

const opties = { app: 'timer', naam: 'Timer', test: false, voorvoegsel: 'timer-' }

describe('meten', () => {
  afterEach(() => setMetenVoorTest(null, null))

  it('telt alleen online op steenmetzg.github.io', () => {
    expect(magTellen({ hostname: 'steenmetzg.github.io' }, true)).toBe(true)
    expect(magTellen({ hostname: 'localhost' }, true)).toBe(false)
    expect(magTellen({ hostname: 'steenmetzg.github.io' }, false)).toBe(false)
  })

  it('de telling begint met de app, de testversie met app-test-', () => {
    const url = new URL(telUrl(opties, 'start-browser', 'x'))
    expect(url.searchParams.get('p')).toBe('timer-start-browser')
    expect(url.searchParams.get('t')).toBe('Timer gestart (browser)')
    const test = new URL(telUrl({ ...opties, test: true }, 'installatie', 'x'))
    expect(test.searchParams.get('p')).toBe('timer-test-installatie')
  })

  it('startMeten verstuurt één telling', () => {
    const verstuurd: string[] = []
    setMetenVoorTest({ hostname: 'steenmetzg.github.io' }, (u) => verstuurd.push(u))
    startMeten(opties)
    expect(verstuurd).toHaveLength(1)
    expect(new URL(verstuurd[0]).searchParams.get('p')).toBe('timer-start-browser')
  })
})
