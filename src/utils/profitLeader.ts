/**
 * The leading-pulquería card's words (spec §8.5, §13.7, D57).
 *
 * The server names who leads on profit so far (`profit_leaders`, aliases, several on a tie); this only turns them
 * into words. An alias is shown as its display name and never compared by name: names may repeat.
 */

/** The card's footnote: what "leading" is measured on (spec §13.7). */
export const LEADER_BASIS = 'Leading pulquería is based on profit since the start of the game.'

/** "Ana", "Ana and Luis", "Ana, Luis and Eva". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** What the card says, or null when there is no leader to show. `me` is the viewer's alias; null for the host. */
export function leaderMessage(
  leaders: readonly string[] | null | undefined,
  nameOf: (alias: string) => string,
  me: string | null,
): string | null {
  if (!leaders || leaders.length === 0) return null
  const others = leaders.filter((alias) => alias !== me).map(nameOf)
  if (me !== null && leaders.includes(me)) {
    return others.length === 0 ? 'You are the leading pulquería' : `You are tied for the lead with ${joinNames(others)}`
  }
  return others.length === 1 ? `Leading pulquería: ${others[0]}` : `${joinNames(others)} are tied for the lead`
}
