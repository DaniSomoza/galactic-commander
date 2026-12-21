import VolleyCards from './VolleyCards'
import { useEffect, useState } from 'react'
import { Box, Typography, Pagination, LinearProgress } from '@mui/material'
import {
  impactsPerPage,
  type BattleResult,
  type Impact
} from 'game-engine/src/domain/combat/resolveBattle'
import { useTranslations } from '../../store/TranslationContext'
import type { ReplayRequest } from './replay.worker'

type Props = { result: BattleResult; round: BattleResult['rounds'][number] }

export default function ImpactLog({ result, round }: Props) {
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
      <ImpactPage key={page} result={result} round={round} page={page} />
    </>
  )
}

function ImpactPage({ result, round, page }: Props & { page: number }) {
  const { translate: t } = useTranslations()
  const [hits, setHits] = useState<Impact[]>()
  const { seed, version, stacks } = result
  useEffect(() => {
    let worker: Worker | undefined
    try {
      worker = new Worker(new URL('./replay.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<Impact[]>) => {
        setHits(data)
        worker?.terminate()
      }
      worker.onerror = () => {
        setHits([])
        worker?.terminate()
      }
      worker.postMessage({ seed, version, stacks, turn: round.turn, page } satisfies ReplayRequest)
    } catch {
      worker?.terminate()
      queueMicrotask(() => setHits([]))
    }
    return () => worker?.terminate()
  }, [seed, version, stacks, round.turn, page])
  if (!hits) {
    return <LinearProgress />
  }
  if (hits.length !== Math.min(impactsPerPage, round.impacts - (page - 1) * impactsPerPage)) {
    return <Typography>{t('SIM_REPLAY_ERROR')}</Typography>
  }
  if (version === 2) {
    return <VolleyCards hits={hits.filter((h) => 'firing' in h)} stacks={stacks} />
  }
  function label(index: number) {
    const stack = stacks[index]
    const source = stack.source.startsWith('G')
      ? t('SIM_GARRISON')
      : t('SIM_FLEET', Number(stack.source.slice(1)) + 1)
    return [stack.player, source, t(stack.unit.name)].join(' · ')
  }
  return (
    <Box>
      {hits
        .filter((h) => 'targetId' in h)
        .map((h, i) => {
          const victim = stacks[h.victim]
          const destroyed = h.health === 0
          return (
            <Box
              key={i}
              sx={{
                mt: h.jump ? 0.5 : 1.5,
                ml: h.jump ? 2 : 0,
                bgcolor: 'action.hover',
                borderLeft: 3,
                borderColor: h.jump ? 'warning.main' : 'primary.main',
                p: 1.5
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {t('SIM_SHOT', h.shot)}
                {h.jump > 0 && ' · ' + t('SIM_JUMP', h.jump)} · {t('SIM_ATTACK')}{' '}
                {h.attack.toLocaleString()}
                {stacks[h.attacker].unit.piercing && ' · ' + t('SIM_piercing')}
              </Typography>
              <Typography variant="subtitle2">
                {label(h.attacker)} #{h.shooterId} → {label(h.victim)} #{h.targetId}
              </Typography>
              <Typography variant="body2">
                {t('SIM_HIT', h.absorbed, h.damage, h.shield, h.health)}
              </Typography>
              <Typography variant="body2" color={destroyed ? 'error.main' : 'text.secondary'}>
                {destroyed
                  ? t('SIM_KILLED', victim.unit.cost)
                  : t(h.damage ? 'SIM_DAMAGED' : 'SIM_BLOCKED')}{' '}
                · {t('SIM_ALIVE')} {h.survivors} / {victim.initial}
              </Typography>
              {h.excess > 0 && (
                <Typography variant="body2">
                  {t('SIM_TRANSFER', h.excess, h.excess - h.carried, h.carried)}
                </Typography>
              )}
            </Box>
          )
        })}
    </Box>
  )
}
