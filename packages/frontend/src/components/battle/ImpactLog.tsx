import VolleyCards from './VolleyCards'
import { useEffect, useState } from 'react'
import { Typography, Pagination, LinearProgress } from '@mui/material'
import {
  impactsPerPage,
  type BattleResult,
  type PublicBattleResult,
  type Volley
} from 'game-engine/src/domain/combat/resolveBattle'
import { useTranslations } from '../../store/TranslationContext'
import type { ReplayRequest } from './replay.worker'

import { getBattleVolleys } from '../../endpoints/game/messagesEndpoints'

export type ReplaySource = BattleResult | { universeName: string; messageId: string }
type Props = {
  source: ReplaySource
  result: PublicBattleResult
  round: PublicBattleResult['rounds'][number]
}

export default function ImpactLog({ source, result, round }: Props) {
  const [page, setPage] = useState(1)
  const pages = Math.ceil(round.impacts / impactsPerPage)
  return (
    <>
      {pages > 1 && (
        <Pagination
          sx={{ my: 1 }}
          size="small"
          count={pages}
          page={page}
          onChange={(_, n) => setPage(n)}
        />
      )}
      <ImpactPage source={source} key={page} result={result} round={round} page={page} />
    </>
  )
}

function ImpactPage({ source, result, round, page }: Props & { page: number }) {
  const { translate: t } = useTranslations()
  const [hits, setHits] = useState<Volley[]>()

  useEffect(() => {
    if ('messageId' in source) {
      const controller = new AbortController()
      getBattleVolleys(source.universeName, source.messageId, round.turn, page, controller.signal)
        .then(setHits)
        .catch(() => {
          if (!controller.signal.aborted) {
            setHits([])
          }
        })
      return () => controller.abort()
    }
    const { seed, stacks } = source
    let worker: Worker | undefined
    try {
      worker = new Worker(new URL('./replay.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<Volley[]>) => {
        setHits(data)
        worker?.terminate()
      }
      worker.onerror = () => {
        setHits([])
        worker?.terminate()
      }
      worker.postMessage({ seed, stacks, turn: round.turn, page } satisfies ReplayRequest)
    } catch {
      worker?.terminate()
      queueMicrotask(() => setHits([]))
    }
    return () => worker?.terminate()
  }, [source, round.turn, page])
  if (!hits) {
    return <LinearProgress />
  }
  if (hits.length !== Math.min(impactsPerPage, round.impacts - (page - 1) * impactsPerPage)) {
    return <Typography>{t('SIM_REPLAY_ERROR')}</Typography>
  }
  return <VolleyCards hits={hits} stacks={result.stacks} />
}
