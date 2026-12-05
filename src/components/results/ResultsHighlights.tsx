import type { ReactElement } from 'react'
import { joinNames } from '../../utils/profitLeader'
import SectionCard from '../shared/SectionCard'
import type { ResultsView } from './resultsView'

interface HighlightProps {
  title: string
  names: string
  explanation: string
}

function Highlight({ title, names, explanation }: HighlightProps): ReactElement {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border bg-card p-4">
      <h3 className="text-sm tracking-wide text-ink-muted uppercase">{title}</h3>
      <p className="text-lg font-semibold">{names}</p>
      <p className="text-sm text-ink-muted">{explanation}</p>
    </div>
  )
}

/**
 * The summary's highlights (spec §13.8, D58): highest profit, lowest peak backlog and lowest
 * waste rate, each naming every pulquería tied for it by display name, never with an amount,
 * a rank or an emoji, and all three alike: a high profit is one sign of a well-run pulquería,
 * not the only one.
 *
 * The server picks the aliases (`highlights`); nothing is compared here. The summary renders
 * this only once the profits are revealed. No section for a payload without highlights; no
 * waste card when no pulquería has a waste rate.
 */
export default function ResultsHighlights({ view }: { view: ResultsView }): ReactElement | null {
  const highlights = view.highlights
  if (!highlights) return null

  const byAlias = new Map(view.players.map((p) => [p.alias, p]))
  const namesOf = (aliases: string[]) => joinNames(aliases.map((alias) => byAlias.get(alias)?.display_name ?? alias))
  const backlogFree =
    highlights.lowest_peak_backlog.length > 0 && byAlias.get(highlights.lowest_peak_backlog[0])?.peak_backlog === 0

  return (
    <SectionCard title="Highlights">
      <p className="mb-4 text-ink-muted">
        Three signs of a well-run pulquería. No single one of them decides who played best.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        {highlights.highest_profit.length > 0 ? (
          <Highlight
            title="Highest profit"
            names={namesOf(highlights.highest_profit)}
            explanation="Earned the most over the whole game, after every cost."
          />
        ) : null}
        {highlights.lowest_peak_backlog.length > 0 ? (
          <Highlight
            title="Lowest peak backlog"
            names={namesOf(highlights.lowest_peak_backlog)}
            explanation={
              backlogFree
                ? 'Never left a customer unserved at the end of a day.'
                : 'Kept the fewest customers waiting, even on its worst day.'
            }
          />
        ) : null}
        {highlights.lowest_waste_rate.length > 0 ? (
          <Highlight
            title="Lowest waste rate"
            names={namesOf(highlights.lowest_waste_rate)}
            explanation="Lost the smallest share of its pulque to spoilage."
          />
        ) : null}
      </div>
    </SectionCard>
  )
}
