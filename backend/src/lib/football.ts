/**
 * The football schedule: a month's fixtures and scores for one competition,
 * and the list of competitions there are, from ESPN's public scoreboard API
 * (site.api.espn.com — keyless and undocumented, so every field is read
 * defensively). "international" is every senior men's national-team
 * competition merged into one list.
 *
 * Answers are cached; the last good one is kept and served when ESPN is down.
 */

import { logger } from './logger'
import { football as cache } from '../services/cache'

const ESPN_BASE = process.env.ESPN_BASE_URL || 'https://site.api.espn.com/apis/site/v2'
const ESPN_TIMEOUT_MS = 8000

export const INTERNATIONAL = 'international'

/** Competitions that are more than one of ESPN's leagues. */
const COMBINED: Record<string, readonly string[]> = {
  'uefa.champions': ['uefa.champions', 'uefa.champions_qual'],
  [INTERNATIONAL]: [
    'fifa.friendly',
    'fifa.world',
    'fifa.worldq.uefa',
    'fifa.worldq.conmebol',
    'fifa.worldq.concacaf',
    'fifa.worldq.afc',
    'fifa.worldq.caf',
    'fifa.worldq.ofc',
    'uefa.euro',
    'uefa.euroq',
    'uefa.nations',
    'conmebol.america',
    'concacaf.gold',
    'concacaf.nations.league',
    'caf.nations',
    'caf.nations_qual',
    'afc.asian.cup',
    'afc.cupq',
  ],
}

/** The ones offered out of the box (src/lib/football.ts): served without looking the list up. */
const DEFAULT_LEAGUES = new Set(['esp.1', 'eng.1', 'ger.1', 'uefa.champions', 'ksa.1', 'usa.1', INTERNATIONAL])

export interface FootballLeague {
  id: string
  name: string
}

/** "off" is a match that won't be played as listed: postponed, cancelled, abandoned. */
export type MatchState = 'pre' | 'in' | 'post' | 'off'

export interface FootballTeam {
  name: string
  logo: string | null
  /** Null until the match has kicked off. */
  score: number | null
  /** Penalty shoot-out goals, when there was one. */
  shootout: number | null
}

export interface FootballMatch {
  id: string
  /** The competition's own name ("UEFA Nations League"). */
  league: string
  /** ISO time, UTC. */
  kickoff: string
  /** False when the day is set but the kick-off time isn't yet. */
  timeConfirmed: boolean
  state: MatchState
  /** ESPN's short status: "FT", "HT", "67'", "Postponed". */
  status: string
  venue: string | null
  home: FootballTeam
  away: FootballTeam
}

export interface FootballMonth {
  competition: string
  /** YYYY-MM */
  month: string
  matches: FootballMatch[]
}

async function espn<T>(path: string): Promise<T> {
  const res = await fetch(`${ESPN_BASE}${path}`, {
    headers: { 'User-Agent': 'StreamVault/1.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(ESPN_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`ESPN ${path.split('?')[0]} answered ${res.status}`)
  return (await res.json()) as T
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

// ---------------------------------------------------------------------------
// The competitions there are
// ---------------------------------------------------------------------------

const LEAGUES_TTL = 24 * 60 * 60

/** Every competition ESPN has, "international" first, then in ESPN's own order (the big ones lead). */
export async function getFootballLeagues(): Promise<FootballLeague[]> {
  const cached = await cache.get<FootballLeague[]>('leagues')
  if (cached) return cached

  try {
    const body = await espn<{ leagues?: Array<{ slug?: string; name?: string }> }>('/leagues/dropdown?sport=soccer&limit=500')
    const listed = (body.leagues ?? []).flatMap((l) => (l.slug && l.name ? [{ id: l.slug, name: l.name }] : []))
    if (listed.length === 0) throw new Error('ESPN listed no leagues')
    const leagues = [{ id: INTERNATIONAL, name: 'International (all national teams)' }, ...listed]
    await cache.set('leagues', leagues, LEAGUES_TTL)
    await cache.set('stale:leagues', leagues, 7 * LEAGUES_TTL)
    return leagues
  } catch (err: unknown) {
    const stale = await cache.get<FootballLeague[]>('stale:leagues')
    if (!stale) throw err
    logger.warn('Football league list unavailable', { error: errorMessage(err) })
    return stale
  }
}

/** Only competitions ESPN lists are asked for: the id goes into the address we fetch. */
export async function isFootballCompetition(id: string): Promise<boolean> {
  return DEFAULT_LEAGUES.has(id) || (await getFootballLeagues()).some((l) => l.id === id)
}

// ---------------------------------------------------------------------------
// A month's matches
// ---------------------------------------------------------------------------

interface EspnCompetitor {
  homeAway?: string
  score?: string
  shootoutScore?: number
  team?: { displayName?: string; logo?: string }
}

interface EspnEvent {
  id?: string
  date?: string
  competitions?: Array<{
    timeValid?: boolean
    venue?: { fullName?: string }
    status?: { type?: { name?: string; state?: string; shortDetail?: string; description?: string } }
    competitors?: EspnCompetitor[]
  }>
}

interface EspnScoreboard {
  leagues?: Array<{ name?: string }>
  events?: EspnEvent[]
}

/** ESPN's crests are 500 px; its resizer hands out the size the list draws. */
function crest(url: string | undefined): string | null {
  if (!url) return null
  const path = /^https:\/\/a\.espncdn\.com(\/i\/[^?]+)$/.exec(url)?.[1]
  return path ? `https://a.espncdn.com/combiner/i?img=${path}&w=80&h=80` : url
}

function team(c: EspnCompetitor, state: MatchState): FootballTeam {
  const played = state === 'in' || state === 'post'
  const score = Number(c.score)
  return {
    name: c.team?.displayName ?? 'TBD',
    logo: crest(c.team?.logo),
    score: played && c.score !== undefined && Number.isFinite(score) ? score : null,
    shootout: played && typeof c.shootoutScore === 'number' ? c.shootoutScore : null,
  }
}

function matchState(type: { name?: string; state?: string } | undefined): MatchState {
  if (/POSTPONED|CANCELED|CANCELLED|ABANDONED|SUSPENDED|FORFEIT/.test(type?.name ?? '')) return 'off'
  return type?.state === 'in' || type?.state === 'post' ? type.state : 'pre'
}

function toMatch(event: EspnEvent, league: string): FootballMatch | null {
  const c = event.competitions?.[0]
  const home = c?.competitors?.find((x) => x.homeAway === 'home')
  const away = c?.competitors?.find((x) => x.homeAway === 'away')
  if (!event.id || !event.date || Number.isNaN(Date.parse(event.date)) || !c || !home || !away) return null

  const type = c.status?.type
  const state = matchState(type)
  return {
    id: event.id,
    league,
    kickoff: new Date(event.date).toISOString(),
    timeConfirmed: c.timeValid !== false,
    state,
    status: (state === 'off' ? type?.description : type?.shortDetail) ?? '',
    venue: c.venue?.fullName ?? null,
    home: team(home, state),
    away: team(away, state),
  }
}

async function leagueMonth(slug: string, month: string): Promise<FootballMatch[]> {
  // A month at a time: ESPN refuses date ranges
  const body = await espn<EspnScoreboard>(`/sports/soccer/${slug}/scoreboard?dates=${month.replace('-', '')}&limit=500`)
  const league = body.leagues?.[0]?.name ?? ''
  return (body.events ?? []).map((e) => toMatch(e, league)).filter((m): m is FootballMatch => m !== null)
}

/** Kicked off, or about to: the score can change any minute. */
export function hasLiveMatch(matches: readonly FootballMatch[], now = Date.now()): boolean {
  return matches.some((m) => {
    if (m.state === 'in') return true
    const start = Date.parse(m.kickoff)
    return m.state === 'pre' && start - now < 2 * 60_000 && now - start < 3 * 60 * 60_000
  })
}

function freshFor(month: string, matches: readonly FootballMatch[], now: number): number {
  if (hasLiveMatch(matches, now)) return 30
  const current = new Date(now).toISOString().slice(0, 7)
  if (month < current) return 6 * 60 * 60
  return month === current ? 5 * 60 : 30 * 60
}

const STALE_TTL = 24 * 60 * 60
const inFlight = new Map<string, Promise<FootballMonth>>()

async function load(competition: string, month: string, now: number): Promise<FootballMonth> {
  const key = `${competition}:${month}`
  const slugs = COMBINED[competition] ?? [competition]
  const results = await Promise.allSettled(slugs.map((slug) => leagueMonth(slug, month)))
  const answered = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  const failed = results.length - answered.length

  const matches = answered.flat().sort((a, b) => a.kickoff.localeCompare(b.kickoff) || a.home.name.localeCompare(b.home.name))
  const data: FootballMonth = { competition, month, matches }

  if (failed > 0) {
    const reason = results.find((r) => r.status === 'rejected') as PromiseRejectedResult
    logger.warn('Football scoreboard unavailable', { competition, month, failed, error: errorMessage(reason.reason) })
    // A whole copy from earlier beats a list with holes in it
    const stale = await cache.get<FootballMonth>(`stale:${key}`)
    if (stale) return stale
    if (answered.length === 0) throw new Error('The football scoreboard is unavailable')
    await cache.set(key, data, 60)
    return data
  }

  await cache.set(key, data, freshFor(month, matches, now))
  await cache.set(`stale:${key}`, data, STALE_TTL)
  return data
}

export async function getFootballMonth(competition: string, month: string, now = Date.now()): Promise<FootballMonth> {
  const key = `${competition}:${month}`
  const cached = await cache.get<FootballMonth>(key)
  if (cached) return cached

  let pending = inFlight.get(key)
  if (!pending) {
    pending = load(competition, month, now).finally(() => inFlight.delete(key))
    inFlight.set(key, pending)
  }
  return pending
}
