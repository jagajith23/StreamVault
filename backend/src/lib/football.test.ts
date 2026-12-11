import { afterEach, describe, expect, test } from 'bun:test'
import { getFootballLeagues, getFootballMonth, hasLiveMatch, isFootballCompetition } from './football'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

const event = (id: string, date: string, state: string, name = 'STATUS_SCHEDULED', score = '0') => ({
  id,
  date,
  competitions: [
    {
      status: { type: { name, state, shortDetail: 'FT', description: 'Postponed' } },
      competitors: [
        { homeAway: 'home', score, team: { displayName: 'Home FC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1.png' } },
        { homeAway: 'away', score, team: { displayName: 'Away FC' } },
      ],
    },
  ],
})

/** Answers each ESPN league with `events(slug)`; a null is a failed request. */
function espn(events: (slug: string) => unknown[] | null): string[] {
  const asked: string[] = []
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input)
    asked.push(url)
    if (url.includes('/leagues/dropdown')) return Response.json({ leagues: [{ slug: 'ita.1', name: 'Italian Serie A' }, { name: 'No slug' }] })
    const slug = url.split('/soccer/')[1].split('/')[0]
    const list = events(slug)
    return list ? Response.json({ leagues: [{ name: slug }], events: list }) : new Response('', { status: 500 })
  }) as typeof fetch
  return asked
}

describe('leagues', () => {
  test('lists what ESPN has, with all internationals first', async () => {
    espn(() => [])
    expect(await getFootballLeagues()).toEqual([
      { id: 'international', name: 'International (all national teams)' },
      { id: 'ita.1', name: 'Italian Serie A' },
    ])
  })

  test('only listed competitions are asked for', async () => {
    espn(() => [])
    expect(await isFootballCompetition('eng.1')).toBe(true)
    expect(await isFootballCompetition('ita.1')).toBe(true)
    expect(await isFootballCompetition('../../news')).toBe(false)
    expect(await isFootballCompetition('xyz.1')).toBe(false)
  })
})

describe('getFootballMonth', () => {
  test('asks ESPN for the month and reads scores only once a match has started', async () => {
    const asked = espn(() => [
      event('2', '2025-03-09T15:00Z', 'pre'),
      event('1', '2025-03-01T15:00Z', 'post', 'STATUS_FULL_TIME', '2'),
      event('3', '2025-03-10T15:00Z', 'post', 'STATUS_POSTPONED'),
    ])
    const { matches } = await getFootballMonth('eng.1', '2025-03')

    expect(asked).toEqual([expect.stringContaining('/soccer/eng.1/scoreboard?dates=202503&limit=500')])
    expect(matches.map((m) => [m.id, m.state, m.home.score])).toEqual([
      ['1', 'post', 2],
      ['2', 'pre', null],
      ['3', 'off', null],
    ])
    expect(matches[0].home.logo).toBe('https://a.espncdn.com/combiner/i?img=/i/teamlogos/soccer/500/1.png&w=80&h=80')
    expect(matches[2].status).toBe('Postponed')
  })

  test('merges the international competitions, even when one of them fails', async () => {
    const asked = espn((slug) => {
      if (slug === 'uefa.nations') return [event('n', '2025-04-02T18:00Z', 'pre')]
      if (slug === 'fifa.friendly') return [event('f', '2025-04-01T18:00Z', 'pre')]
      return slug === 'afc.cupq' ? null : []
    })
    const { matches } = await getFootballMonth('international', '2025-04')

    expect(asked.length).toBeGreaterThan(10)
    expect(matches.map((m) => [m.id, m.league])).toEqual([
      ['f', 'fifa.friendly'],
      ['n', 'uefa.nations'],
    ])
  })

  test('throws when ESPN answers nothing at all', async () => {
    espn(() => null)
    await expect(getFootballMonth('usa.1', '2025-05')).rejects.toThrow('unavailable')
  })
})

describe('hasLiveMatch', () => {
  const now = Date.parse('2025-03-01T15:30:00Z')
  const at = (kickoff: string, state: 'pre' | 'in' | 'post') => [{ kickoff, state }] as unknown as Parameters<typeof hasLiveMatch>[0]

  test('is true for a match in play or due to be', () => {
    expect(hasLiveMatch(at('2025-03-01T15:00:00Z', 'in'), now)).toBe(true)
    expect(hasLiveMatch(at('2025-03-01T15:00:00Z', 'pre'), now)).toBe(true)
  })

  test('is false for a finished or later match', () => {
    expect(hasLiveMatch(at('2025-03-01T13:00:00Z', 'post'), now)).toBe(false)
    expect(hasLiveMatch(at('2025-03-01T18:00:00Z', 'pre'), now)).toBe(false)
  })
})
