/**
 * The football schedule (see lib/football.ts). Public: fixtures and scores.
 *
 *   GET /football/leagues                       — every competition there is
 *   GET /football/:competition?month=YYYY-MM    — one month's matches, in kick-off order
 */

import { Router, Request, Response } from 'express'
import { logger } from '../lib/logger'
import { getFootballLeagues, getFootballMonth, hasLiveMatch, isFootballCompetition } from '../lib/football'

const router = Router()

const FIRST_YEAR = 2010

function isMonth(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false
  const year = Number(value.slice(0, 4))
  return year >= FIRST_YEAR && year <= new Date().getUTCFullYear() + 2
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

router.get('/leagues', async (_req: Request, res: Response) => {
  try {
    const leagues = await getFootballLeagues()
    res.set('Cache-Control', 'public, max-age=3600')
    return res.json({ data: leagues })
  } catch (err: unknown) {
    logger.error('Football league list failed', { error: errorMessage(err) })
    return res.status(502).json({ error: 'The list of leagues is unavailable right now' })
  }
})

router.get('/:competition', async (req: Request, res: Response) => {
  const competition = String(req.params.competition)
  const { month } = req.query
  if (!isMonth(month)) return res.status(400).json({ error: 'month must be YYYY-MM' })

  try {
    if (!(await isFootballCompetition(competition))) return res.status(404).json({ error: 'Unknown competition' })
    const data = await getFootballMonth(competition, month)
    res.set('Cache-Control', `public, max-age=${hasLiveMatch(data.matches) ? 30 : 300}`)
    return res.json({ data })
  } catch (err: unknown) {
    logger.error('Football schedule lookup failed', { competition, month, error: errorMessage(err) })
    return res.status(502).json({ error: 'The football schedule is unavailable right now' })
  }
})

export default router
