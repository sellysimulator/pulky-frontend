import type { PublicDayResults } from '../../types/game'

export interface ResultsRow {
  alias: string
  display_name: string
  units_sold: number
  market_share: number
  reputation: number
}

const aliasNumber = (alias: string): number => Number(/^P(\d+)$/.exec(alias)?.[1] ?? Number.MAX_SAFE_INTEGER)

/** The public players of one day, in alias order. */
export function resultsRows(day: PublicDayResults): ResultsRow[] {
  return Object.entries(day.players)
    .map(([alias, p]) => ({ alias, ...p }))
    .sort((a, b) => aliasNumber(a.alias) - aliasNumber(b.alias))
}
