/**
 * The summary's highlights (spec §13.8, D58): three alike cards naming the
 * pulquerías the server picked, by display name, never an amount, a rank or an
 * emoji. A payload without highlights shows nothing; no waste card when no
 * pulquería has a waste rate.
 */
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ResultsHighlights from '../components/results/ResultsHighlights'
import type { ResultsView } from '../components/results/resultsView'
import type { ResultsHighlights as Highlights } from '../types/game'
import { NAMES, makeView } from './fixtures/results'

function view(highlights: Highlights | undefined, mutate?: Parameters<typeof makeView>[0]): ResultsView {
  return { ...makeView(mutate), ...(highlights ? { highlights } : {}) }
}

function cardText(title: string): string {
  return screen.getByRole('heading', { name: title }).parentElement?.textContent ?? ''
}

describe('ResultsHighlights', () => {
  it('names the pulquería for each measure by display name, with no amount', () => {
    render(
      <ResultsHighlights
        view={view({ highest_profit: ['P2'], lowest_peak_backlog: ['P1'], lowest_waste_rate: ['P3'] })}
      />,
    )
    expect(cardText('Highest profit')).toContain(NAMES.P2)
    expect(cardText('Lowest peak backlog')).toContain(NAMES.P1)
    expect(cardText('Lowest peak backlog')).toContain('fewest customers waiting')
    expect(cardText('Lowest waste rate')).toContain(NAMES.P3)

    const section = screen.getByRole('region', { name: 'Highlights' })
    expect(section.textContent).not.toMatch(/\d/)
    expect(section.textContent).not.toMatch(/\p{Extended_Pictographic}/u)
    expect(section.textContent).not.toMatch(/\b(win|winner|won|lead|leading|rank|first)/i)
  })

  it('names every tie in the order sent, and says when nobody in it ever owed a customer', () => {
    render(
      <ResultsHighlights
        view={view(
          { highest_profit: ['P1', 'P3'], lowest_peak_backlog: ['P1', 'P2'], lowest_waste_rate: ['P1', 'P2', 'P3'] },
          (s) => {
            s.players.P1.peak_backlog = 0
            s.players.P2.peak_backlog = 0
          },
        )}
      />,
    )
    expect(cardText('Highest profit')).toContain(`${NAMES.P1} and ${NAMES.P3}`)
    expect(cardText('Lowest peak backlog')).toContain(`${NAMES.P1} and ${NAMES.P2}`)
    expect(cardText('Lowest peak backlog')).toContain('Never left a customer unserved at the end of a day.')
    expect(cardText('Lowest waste rate')).toContain(`${NAMES.P1}, ${NAMES.P2} and ${NAMES.P3}`)
  })

  it('shows no waste card when no pulquería has a waste rate', () => {
    render(<ResultsHighlights view={view({ highest_profit: ['P2'], lowest_peak_backlog: ['P2'], lowest_waste_rate: [] })} />)
    expect(screen.getByRole('heading', { name: 'Highest profit' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Lowest waste rate' })).not.toBeInTheDocument()
  })

  it('renders nothing for a payload without highlights', () => {
    const { container } = render(<ResultsHighlights view={view(undefined)} />)
    expect(container).toBeEmptyDOMElement()
  })
})
