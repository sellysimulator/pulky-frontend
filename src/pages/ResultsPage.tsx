import { useEffect, useLayoutEffect, useMemo, useState, type ReactElement } from 'react'
import { useParams } from 'react-router-dom'
import { errorMessage } from '../api/http'
import { getResultsById } from '../api/results'
import { applyChartScale } from '../components/charts/chartSetup'
import { resultsViewFromLive, resultsViewFromResponse, type ResultsView } from '../components/results/resultsView'
import ResultsSummary from '../components/results/ResultsSummary'
import AppHeader from '../components/shared/AppHeader'
import { InlineAlert } from '../components/shared/AlertContainer'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import type { PageRoute } from '../routes/registry'
import { useGameStore } from '../store/gameStore'
import { getGameHostSecret } from '../utils/storage'

export const route: PageRoute[] = [{ path: '/results/:publicId', guard: 'public' }]

/** A 404 means persistence is still running: retry after 1 s, then after 2 s (spec §13.8). */
const RETRY_DELAYS_MS = [1000, 2000]
const ROOT_PX_FALLBACK = 16

type Outcome =
  | { key: string; kind: 'ok'; view: ResultsView }
  | { key: string; kind: 'missing' }
  | { key: string; kind: 'error'; message: string }

function isNotFound(err: unknown): boolean {
  return (err as { response?: { status?: number } } | null)?.response?.status === 404
}

export default function ResultsPage(): ReactElement {
  // The stored game's public id: the only key to a finished game's results (spec §13.4, §13.8).
  const { publicId = '' } = useParams()

  const finished = useGameStore((s) => s.finished)
  const storeRoom = useGameStore((s) => s.roomCode)
  const gamePublicId = useGameStore((s) => s.gamePublicId)
  const durationDays = useGameStore((s) => s.durationDays)
  const myAliasInStore = useGameStore((s) => s.myAlias)

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.scale = 'debrief'
    const px = parseFloat(getComputedStyle(root).fontSize)
    applyChartScale(Number.isFinite(px) && px > 0 ? px : ROOT_PX_FALLBACK)
    return () => {
      delete root.dataset.scale
      applyChartScale(ROOT_PX_FALLBACK)
    }
  }, [])

  const liveView = useMemo(
    () =>
      finished !== null && finished.game_id === publicId
        ? resultsViewFromLive(finished, {
            roomCode: storeRoom ?? '',
            durationDays: durationDays ?? finished.days_played,
          })
        : null,
    [finished, publicId, storeRoom, durationDays],
  )

  const key = publicId
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  // react-doctor-disable-next-line react-doctor/effect-needs-cleanup -- the cleanup clears the reassigned retry `timer`, and `cancelled` stops further attempts
  useEffect(() => {
    if (liveView !== null) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = () => getResultsById(publicId)

    const attempt = async (n: number): Promise<void> => {
      try {
        const response = await load()
        if (!cancelled) setOutcome({ key, kind: 'ok', view: resultsViewFromResponse(response) })
      } catch (err) {
        if (cancelled) return
        if (isNotFound(err)) {
          if (n < RETRY_DELAYS_MS.length) {
            timer = setTimeout(() => void attempt(n + 1), RETRY_DELAYS_MS[n])
            return
          }
          setOutcome({ key, kind: 'missing' })
          return
        }
        setOutcome({ key, kind: 'error', message: errorMessage(err, 'Could not load the results.') })
      }
    }
    void attempt(0)

    return () => {
      cancelled = true
      if (timer !== undefined) clearTimeout(timer)
    }
  }, [liveView, publicId, key])

  const current = outcome !== null && outcome.key === key ? outcome : null
  const view = liveView ?? (current?.kind === 'ok' ? current.view : null)
  const isHost = view !== null && getGameHostSecret(view.game_id) !== null

  let body: ReactElement
  if (view !== null) {
    body = (
      <ResultsSummary
        view={view}
        viewer={{
          isHost,
          myAlias: gamePublicId === view.game_id ? myAliasInStore : null,
        }}
        showActions
      />
    )
  } else if (current?.kind === 'missing') {
    body = <InlineAlert tone="warning">Results aren't available yet.</InlineAlert>
  } else if (current?.kind === 'error') {
    body = <InlineAlert tone="danger">{current.message}</InlineAlert>
  } else {
    body = <LoadingSpinner label="Loading the results" />
  }

  return (
    <div className="min-h-dvh bg-canvas print:bg-white">
      <div className="print:hidden">
        <AppHeader />
      </div>
      <main className="mx-auto flex max-w-summary flex-col gap-6 px-4 py-8">{body}</main>
    </div>
  )
}
