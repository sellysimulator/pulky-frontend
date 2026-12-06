/**
 * resultsView.ts (spec 13.8 `ResultsView`, one view model, two sources).
 */
import { describe, expect, it } from 'vitest'
import { resultsViewFromLive, resultsViewFromResponse } from '../components/results/resultsView'
import type { GameFinishedPayload, ResultsResponse } from '../types/game'
import {
  DAYS,
  MARKET_KEYS,
  PEER_PLAYER_KEYS,
  PLAYER_SCALAR_KEYS,
  RANK_ORDER,
  ROOM,
  SERIES_KEYS,
  makeFinished,
  makeResponse,
  makeStats,
  makeView,
  withoutPeer,
} from './fixtures/results'
import { FLOWS_BY_ALIAS, withFlowInStats } from './fixtures/resultsFlow'
import { DEFAULTS_RESPONSE, withTypedRisks } from './fixtures/serverConfig'

type Dict = Record<string, unknown>

const live = (p: Dict = makeFinished()) =>
  resultsViewFromLive(p as unknown as GameFinishedPayload, { roomCode: ROOM, durationDays: DAYS })
const stored = (r: Dict = makeResponse()) => resultsViewFromResponse(r as unknown as ResultsResponse)
const asDict = (v: unknown) => v as Dict
/** The view without the two dates that only a response can carry. */
const withoutDates = (v: unknown): Dict => {
  const copy = { ...asDict(v) }
  delete copy.started_at
  delete copy.finished_at
  return copy
}

describe('the same game from the two sources', () => {
  it('gives deep-equal views except started_at / finished_at', () => {
    expect(withoutDates(live())).toEqual(withoutDates(stored()))
  })

  it('matches the field-by-field oracle on both paths', () => {
    const expected = asDict(makeView())
    for (const view of [live(), stored()]) expect(withoutDates(view)).toEqual(expected)
  })

  it('carries the revealed config from both sources alike, and none when the payload has none (spec §9.3)', () => {
    const config = withTypedRisks(structuredClone(DEFAULTS_RESPONSE.config))
    const a = live({ ...makeFinished(), config })
    const b = stored({ ...makeResponse(), config })
    expect(a.config).toEqual(config)
    expect(b.config).toEqual(config)
    expect(withoutDates(a)).toEqual(withoutDates(b))
    expect('config' in live()).toBe(false)
    expect('config' in stored()).toBe(false)
  })

  it('carries the highlights from both sources alike, and none when the payload has none (spec §13.8)', () => {
    const highlights = { highest_profit: ['P2'], lowest_peak_backlog: ['P1', 'P3'], lowest_waste_rate: [] }
    expect(live({ ...makeFinished(), highlights }).highlights).toEqual(highlights)
    expect(stored({ ...makeResponse(), highlights }).highlights).toEqual(highlights)
    expect('highlights' in live()).toBe(false)
    expect('highlights' in stored()).toBe(false)
  })

  it('sets started_at and finished_at only from a response', () => {
    const a = live()
    const b = stored()
    expect(a.started_at).toBeUndefined()
    expect(a.finished_at).toBeUndefined()
    expect(b.started_at).toBe('2026-10-12T15:00:00Z')
    expect(b.finished_at).toBe('2026-10-12T15:42:00Z')
  })

  it('takes room_code and duration_days from the context live and from the response when stored', () => {
    const a = resultsViewFromLive(makeFinished() as unknown as GameFinishedPayload, { roomCode: 'XYZ789', durationDays: 21 })
    expect(a.room_code).toBe('XYZ789')
    expect(a.duration_days).toBe(21)
    expect(a.days_played).toBe(DAYS)
    const response = { ...makeResponse(), room_code: 'QQQ222', duration_days: 30, days_played: 9, ended_early: true }
    const b = stored(response)
    expect(b.room_code).toBe('QQQ222')
    expect(b.duration_days).toBe(30)
    expect(b.days_played).toBe(9)
    expect(b.ended_early).toBe(true)
  })

  it('carries the game id from the live payload and from the response: the key of everything after the end', () => {
    expect(live({ ...makeFinished(), game_id: 'live-id' }).game_id).toBe('live-id')
    expect(stored({ ...makeResponse(), game_id: 'stored-id' }).game_id).toBe('stored-id')
  })

  it('carries ended_early from the live payload', () => {
    expect(live({ ...makeFinished(), ended_early: true, days_played: 6 }).ended_early).toBe(true)
    expect(live({ ...makeFinished(), ended_early: true, days_played: 6 }).days_played).toBe(6)
  })
})

describe('field copying (live/URL drift)', () => {
  const stats = makeStats()

  it.each([
    ['live', () => live()],
    ['stored', () => stored()],
  ])('every PulqueriaResultView key of %s reaches the view, with its value', (_name, build) => {
    const view = build()
    for (const alias of Object.keys(stats.players)) {
      const p = view.players.find((x) => x.alias === alias) as unknown as Dict
      expect(p, alias).toBeDefined()
      for (const key of PLAYER_SCALAR_KEYS) {
        expect(p[key], `${alias}.${key}`).toEqual(stats.players[alias][key])
      }
      for (const key of SERIES_KEYS) {
        expect(asDict(p.series)[key], `${alias}.series.${key}`).toEqual(asDict(stats.players[alias].series)[key])
      }
    }
  })

  it.each([
    ['live', () => live()],
    ['stored', () => stored()],
  ])('every market series of %s reaches view.market, with its value', (_name, build) => {
    const market = asDict(build().market)
    const series = asDict(stats.market.series)
    for (const key of MARKET_KEYS) {
      expect(market[key], key).toEqual(series[key])
    }
  })

  it('keeps null entries of peer_avg_price as null', () => {
    for (const view of [live(), stored()]) {
      const prices = view.market.peer_avg_price!
      expect(prices[0]).toBeNull()
      expect(prices[1]).toBe(15.5)
      expect(prices.filter((p) => p === null)).toHaveLength(DAYS - 2)
    }
  })
})

describe('copy, never compute', () => {
  it.each([
    ['live', () => live()],
    ['stored', () => stored()],
  ])('%s: a null ratio stays null although units_sold is positive', (_name, build) => {
    const p3 = build().players.find((p) => p.alias === 'P3')!
    expect(p3.units_sold).toBe(300)
    expect(p3.fill_rate).toBeNull()
    expect(p3.waste_rate).toBeNull()
    expect(p3.futures_share).toBeNull()
  })

  it.each([
    ['live', () => live()],
    ['stored', () => stored()],
  ])('%s: peer_net is the server value, not revenue_peer - cost_peer', (_name, build) => {
    const p2 = build().players.find((p) => p.alias === 'P2')!
    expect((p2.revenue_peer ?? 0) - (p2.cost_peer ?? 0)).not.toBeCloseTo(12.34, 2)
    expect(p2.peer_net).toBe(12.34)
  })

  it('does not take total_profit from the leaderboard when stats say otherwise (stats are the source)', () => {
    const payload = makeFinished((s) => {
      s.players.P2.total_profit = 777.77
    })
    expect(live(payload).players.find((p) => p.alias === 'P2')!.total_profit).toBe(777.77)
  })
})

describe('ordering', () => {
  it.each([
    ['live', (s: Dict) => live(s)],
    ['stored', (s: Dict) => stored(s)],
  ])('%s: players are sorted by rank ascending whatever the order of the payload', (name, build) => {
    const scrambled = (name === 'live' ? makeFinished : makeResponse)((s) => {
      s.leaderboard.reverse()
      const reordered: Record<string, Dict> = {}
      for (const alias of ['P3', 'P1', 'P2']) reordered[alias] = s.players[alias]
      s.players = reordered
    })
    const view = build(scrambled)
    expect(view.players.map((p) => p.alias)).toEqual(RANK_ORDER)
    expect(view.players.map((p) => p.rank)).toEqual([1, 2, 3])
  })
})

describe('a payload without the peer fields', () => {
  it.each([
    ['live', () => live(makeFinished(withoutPeer))],
    ['stored', () => stored(makeResponse(withoutPeer))],
  ])('%s: no peer field is invented', (_name, build) => {
    const view = build()
    expect(view.players).toHaveLength(3)
    for (const p of view.players) {
      for (const key of PEER_PLAYER_KEYS) {
        expect(asDict(p)[key], `${p.alias}.${key}`).toBeUndefined()
      }
      expect(asDict(p.series).peer_bought).toBeUndefined()
      expect(asDict(p.series).peer_sold).toBeUndefined()
      expect(p.series.delivered).toHaveLength(DAYS)
    }
    expect(asDict(view.market).peer_units).toBeUndefined()
    expect(asDict(view.market).peer_avg_price).toBeUndefined()
    expect(view.market.demand).toHaveLength(DAYS)
  })

  it('both paths still agree without the peer fields', () => {
    expect(withoutDates(live(makeFinished(withoutPeer)))).toEqual(withoutDates(stored(makeResponse(withoutPeer))))
  })
})

describe('inputs are left alone', () => {
  it('does not mutate the payload or the response', () => {
    const payload = makeFinished()
    const response = makeResponse()
    const payloadBefore = structuredClone(payload)
    const responseBefore = structuredClone(response)
    live(payload)
    stored(response)
    expect(payload).toEqual(payloadBefore)
    expect(response).toEqual(responseBefore)
  })
})

describe('flow', () => {
  type Stats = ReturnType<typeof makeStats>
  const finishedWith = (mutate: (s: Stats) => void) => makeFinished(mutate)
  const responseWith = (mutate: (s: Stats) => void) => makeResponse(mutate)
  const paths: Array<[string, (m: (s: Stats) => void) => ReturnType<typeof live>]> = [
    ['live', (m) => live(finishedWith(m))],
    ['stored', (m) => stored(responseWith(m))],
  ]
  const flowOf = (view: ReturnType<typeof live>, alias: string) =>
    asDict(view.players.find((p) => p.alias === alias)).flow

  it('copies each pulquería\'s flow, on both paths', () => {
    for (const [name, build] of paths) {
      const view = build((s) => withFlowInStats(s))
      for (const alias of RANK_ORDER) expect(flowOf(view, alias), `${name} ${alias}`).toEqual(FLOWS_BY_ALIAS[alias])
    }
  })

  it('gives the same flow, and the same view, live and by URL', () => {
    const a = live(finishedWith((s) => withFlowInStats(s)))
    const b = stored(responseWith((s) => withFlowInStats(s)))
    expect(withoutDates(a)).toEqual(withoutDates(b))
  })

  it('leaves flow out when the payload has none (never faked)', () => {
    for (const [name, build] of paths) {
      const view = build(() => undefined)
      for (const p of view.players) expect('flow' in p, `${name} ${p.alias}`).toBe(false)
    }
  })

  it('leaves flow out when it is not an object', () => {
    for (const bad of [null, 5, 'flow', [1, 2, 3]]) {
      for (const [name, build] of paths) {
        const view = build((s) => {
          s.players.P1.flow = bad
        })
        expect('flow' in asDict(view.players.find((p) => p.alias === 'P1')), `${name} ${JSON.stringify(bad)}`).toBe(false)
      }
    }
  })

  it('leaves flow out when any of the twelve keys is missing (never partly copied)', () => {
    for (const key of Object.keys(FLOWS_BY_ALIAS.P1)) {
      for (const [name, build] of paths) {
        const view = build((s) => {
          const flow = { ...FLOWS_BY_ALIAS.P1 } as Record<string, unknown>
          delete flow[key]
          s.players.P1.flow = flow
        })
        expect('flow' in asDict(view.players.find((p) => p.alias === 'P1')), `${name} without ${key}`).toBe(false)
      }
    }
  })

  it('leaves flow out when any of the twelve keys is not a number', () => {
    for (const bad of ['5', null, undefined, true]) {
      for (const [name, build] of paths) {
        const view = build((s) => {
          s.players.P2.flow = { ...FLOWS_BY_ALIAS.P2, sold: bad }
        })
        expect('flow' in asDict(view.players.find((p) => p.alias === 'P2')), `${name} sold=${String(bad)}`).toBe(false)
      }
    }
  })

  it('decides per pulquería: one with a valid flow keeps it while another without is left out', () => {
    for (const [name, build] of paths) {
      const view = build((s) => withFlowInStats(s, { P1: FLOWS_BY_ALIAS.P1 }))
      expect(flowOf(view, 'P1'), name).toEqual(FLOWS_BY_ALIAS.P1)
      expect('flow' in asDict(view.players.find((p) => p.alias === 'P2')), name).toBe(false)
    }
  })

  it('does not alter any other field of the view', () => {
    const plain = withoutDates(live())
    const withFlow = withoutDates(live(finishedWith((s) => withFlowInStats(s))))
    for (const p of asDict(withFlow).players as Dict[]) delete p.flow
    expect(withFlow).toEqual(plain)
  })
})
