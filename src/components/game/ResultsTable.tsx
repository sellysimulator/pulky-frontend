import type { ReactElement } from 'react'
import type { PublicDayResults } from '../../types/game'
import { formatPercent, formatQty } from '../../utils/format'
import { PulqueriaChip } from '../shared/Badge'
import DataTable, { type Column } from '../shared/DataTable'
import { resultsRows, type ResultsRow } from './resultsRows'

export default function ResultsTable({ day, ownAlias }: { day: PublicDayResults; ownAlias: string }): ReactElement {
  const columns: Column<ResultsRow>[] = [
    {
      key: 'name',
      header: 'Pulquería',
      render: (r) => <PulqueriaChip alias={r.alias} displayName={r.display_name} you={r.alias === ownAlias} />,
    },
    { key: 'sold', header: 'Sold', align: 'right', render: (r) => formatQty(r.units_sold) },
    { key: 'share', header: 'Share', align: 'right', render: (r) => formatPercent(r.market_share) },
    { key: 'reputation', header: 'Reputation', align: 'right', render: (r) => r.reputation.toFixed(2) },
  ]
  return (
    <DataTable
      caption="Yesterday's market"
      columns={columns}
      rows={resultsRows(day)}
      rowKey={(r) => r.alias}
      highlightRow={(r) => r.alias === ownAlias}
    />
  )
}
