import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import LeaderCard from '../components/game/LeaderCard'
import { INITIAL_STATE, useGameStore } from '../store/gameStore'
import { joinNames, LEADER_BASIS, leaderMessage } from '../utils/profitLeader'

/**
 * The leading-pulquería card (spec §8.5, §13.7, D57). The server decides who leads and sends aliases; the client only
 * words them, by display name, with no amount and no emoji.
 */
const NAMES: Record<string, string> = { P1: 'Don Agave', P2: 'La Chula', P3: 'El Tinacal' }
const nameOf = (alias: string): string => NAMES[alias] ?? alias
const EMOJI = /\p{Extended_Pictographic}/u

describe('leaderMessage', () => {
  it('tells the only leader that they lead', () => {
    expect(leaderMessage(['P1'], nameOf, 'P1')).toBe('You are the leading pulquería')
  })

  it('tells a tied leader who shares the lead', () => {
    expect(leaderMessage(['P1', 'P2'], nameOf, 'P1')).toBe('You are tied for the lead with La Chula')
    expect(leaderMessage(['P1', 'P2', 'P3'], nameOf, 'P2')).toBe('You are tied for the lead with Don Agave and El Tinacal')
  })

  it('names the leader to everyone else and to the host', () => {
    expect(leaderMessage(['P2'], nameOf, 'P1')).toBe('Leading pulquería: La Chula')
    expect(leaderMessage(['P2'], nameOf, null)).toBe('Leading pulquería: La Chula')
    expect(leaderMessage(['P2', 'P3'], nameOf, 'P1')).toBe('La Chula and El Tinacal are tied for the lead')
    expect(leaderMessage(['P1', 'P2', 'P3'], nameOf, null)).toBe('Don Agave, La Chula and El Tinacal are tied for the lead')
  })

  it('says nothing without a leader', () => {
    expect(leaderMessage(null, nameOf, 'P1')).toBeNull()
    expect(leaderMessage(undefined, nameOf, 'P1')).toBeNull()
    expect(leaderMessage([], nameOf, 'P1')).toBeNull()
  })

  it('goes by alias, not name: a namesake does not lead', () => {
    const twins = (alias: string): string => (alias === 'P1' || alias === 'P2' ? 'Don Agave' : alias)
    expect(leaderMessage(['P2'], twins, 'P1')).toBe('Leading pulquería: Don Agave')
  })

  it('never carries an emoji', () => {
    for (const me of ['P1', 'P3', null]) {
      for (const leaders of [['P1'], ['P1', 'P2'], ['P2', 'P3']]) {
        expect(leaderMessage(leaders, nameOf, me)).not.toMatch(EMOJI)
      }
    }
  })

  it('joins names in plain English', () => {
    expect(joinNames(['Ana'])).toBe('Ana')
    expect(joinNames(['Ana', 'Luis'])).toBe('Ana and Luis')
    expect(joinNames(['Ana', 'Luis', 'Eva'])).toBe('Ana, Luis and Eva')
  })
})

describe('LeaderCard', () => {
  it('renders the message as a status, and nothing without a leader', () => {
    const { rerender, container } = render(<LeaderCard leaders={['P1']} nameOf={nameOf} me="P1" />)
    expect(screen.getByRole('status', { name: 'Leading pulquería' })).toHaveTextContent('You are the leading pulquería')
    rerender(<LeaderCard leaders={null} nameOf={nameOf} me="P1" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('explains the basis below the message', () => {
    render(<LeaderCard leaders={['P2']} nameOf={nameOf} me="P1" />)
    const card = screen.getByRole('status', { name: 'Leading pulquería' })
    expect(card.firstElementChild).toHaveTextContent('Leading pulquería: La Chula')
    expect(card.lastElementChild).toHaveTextContent(LEADER_BASIS)
  })

  it('shows no amount', () => {
    render(<LeaderCard leaders={['P2']} nameOf={nameOf} me="P1" />)
    expect(screen.getByRole('status')).not.toHaveTextContent(/\$|\d/)
  })
})

describe('the store keeps the leaders with the view it came in', () => {
  const S = () => useGameStore.getState()
  beforeEach(() => useGameStore.setState({ ...INITIAL_STATE }))

  it("takes them from your_state and host_state, and drops them with the room", () => {
    S().setRoom('ABC234', false)
    S().applyYourState({ seq: 1, full: false, awaiting: [], profit_leaders: ['P2'] } as never)
    expect(S().playerView?.profit_leaders).toEqual(['P2'])
    S().applyYourState({ seq: 2, full: false, awaiting: [], profit_leaders: null } as never)
    expect(S().playerView?.profit_leaders).toBeNull()

    S().applyHostState({
      seq: 3,
      full: false,
      awaiting: [],
      players: {},
      config: {},
      state: 'running',
      duration_days: 14,
      profit_leaders: ['P1', 'P3'],
    } as never)
    expect(S().hostView?.profit_leaders).toEqual(['P1', 'P3'])

    S().setRoom('XYZ789', false)
    expect(S().playerView).toBeNull()
    expect(S().hostView).toBeNull()
  })
})
