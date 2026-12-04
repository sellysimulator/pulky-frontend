import { Trophy } from 'lucide-react'
import type { ReactElement } from 'react'
import { LEADER_BASIS, leaderMessage } from '../../utils/profitLeader'

interface LeaderCardProps {
  /** `profit_leaders`: aliases, several on a tie. */
  leaders: readonly string[] | null | undefined
  /** The display name of an alias. */
  nameOf(alias: string): string
  /** The viewer's alias; null for the host. */
  me: string | null
}

/** Who leads on profit so far (spec §8.5, §13.7, D57): names only, never an amount; nothing without a leader. */
export default function LeaderCard({ leaders, nameOf, me }: LeaderCardProps): ReactElement | null {
  const message = leaderMessage(leaders, nameOf, me)
  if (message === null) return null
  const leading = me !== null && (leaders ?? []).includes(me)
  return (
    <div
      role="status"
      aria-label="Leading pulquería"
      className="flex flex-col gap-1 rounded-md border border-border bg-inset px-4 py-3"
    >
      <p className={['flex items-center gap-2 text-base', leading ? 'font-semibold text-ink' : 'text-ink-muted'].join(' ')}>
        <Trophy size={18} aria-hidden="true" className="shrink-0 text-ochre" />
        {message}
      </p>
      <p className="text-xs text-ink-muted">{LEADER_BASIS}</p>
    </div>
  )
}
