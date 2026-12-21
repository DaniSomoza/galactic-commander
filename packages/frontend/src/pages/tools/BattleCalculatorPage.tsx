import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { useGameInfo } from '../../store/GameInfoContext'
import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import BattleSummary from '../../components/battle/BattleSummary'
import CommanderEditor from './CommanderEditor'
import { commander, forcesFor, loadHistory, validScenario, type Simulation } from './scenario'

export default function BattleCalculator() {
  const { player } = usePlayer()
  const { races } = useGameInfo()
  if (!player || !races.length) {
    return null
  }
  const storage = 'battle.v1.' + player.universeId + '.' + player.user.username
  return <Calculator key={storage} storage={storage} />
}

function Calculator({ storage }: { storage: string }) {
  const { races } = useGameInfo()
  const { translate: t } = useTranslations()
  const base = races.find((r) => r.units.some((u) => !u.isSpecial)) ?? races[0]
  const [players, setPlayers] = useState(() =>
    [1, 2].map((n) => commander(base, n, t('SIM_PLAYER')))
  )
  const [history, setHistory] = useState(() => loadHistory(storage))
  const [result, setResult] = useState<Simulation['result']>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  function save(entries: Simulation[]) {
    setHistory(entries)
    try {
      localStorage.setItem(storage, JSON.stringify(entries))
    } catch {
      setError('SIM_STORAGE')
    }
  }
  function stop() {
    worker.current?.terminate()
    worker.current = null
    setBusy(false)
  }
  function simulate() {
    setError('')
    setBusy(true)
    try {
      const task = new Worker(new URL('./battle.worker.ts', import.meta.url), { type: 'module' })
      worker.current = task
      task.onmessage = ({ data }: MessageEvent<Simulation['result']>) => {
        stop()
        setResult(data)
        save([{ time: Date.now(), players, result: data }, ...history].slice(0, 10))
      }
      task.onerror = () => {
        stop()
        setError('SIM_ERROR')
      }
      task.postMessage({
        forces: forcesFor(players, races),
        seed: crypto.getRandomValues(new Uint32Array(1))[0]
      })
    } catch {
      stop()
      setError('SIM_ERROR')
    }
  }
  const valid = validScenario(players)
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 1050, mx: 'auto', py: 3 }}>
      <Box>
        <Typography variant="h4">{t('NAV_BAR_BATTLE_SIMULATOR')}</Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          {t('SIM_HELP')}
        </Typography>
      </Box>
      <fieldset disabled={busy} style={{ display: 'contents' }}>
        {players.map((player, i) => (
          <CommanderEditor
            key={i}
            player={player}
            races={races}
            change={(p) => {
              setResult(undefined)
              setPlayers(players.map((item, j) => (i === j ? p : item)))
            }}
            remove={() => {
              setResult(undefined)
              setPlayers(players.filter((_, j) => j !== i))
            }}
          />
        ))}
        <Button
          variant="outlined"
          disabled={players.length >= 12}
          onClick={() => {
            setResult(undefined)
            setPlayers([...players, commander(base, players.length + 1, t('SIM_PLAYER'))])
          }}
        >
          + {t('SIM_PLAYER')}
        </Button>
      </fieldset>
      {!valid && (
        <Typography variant="body2" color="text.secondary">
          {t('SIM_CHECK')}
        </Typography>
      )}
      <Button size="large" variant="contained" disabled={!valid} onClick={busy ? stop : simulate}>
        {t(busy ? 'SIM_CANCEL' : 'SIM_RUN')}
      </Button>
      {error && <Alert severity="warning">{t(error)}</Alert>}
      {result && <BattleSummary report={{ result, planet: '', observers: [], claims: [] }} />}
      {history.length > 0 && (
        <Box>
          <Typography variant="h6">{t('SIM_HISTORY')}</Typography>
          {history.map((h) => (
            <Button
              key={h.time}
              disabled={busy}
              onClick={() => {
                setPlayers(h.players)
                setResult(h.result)
              }}
            >
              {new Date(h.time).toLocaleString()} ·{' '}
              {h.result.winner ? t('SIM_WIN', h.result.winner) : t('SIM_DRAW')}
            </Button>
          ))}
          <Button disabled={busy} color="warning" onClick={() => save([])}>
            {t('SIM_CLEAR')}
          </Button>
        </Box>
      )}
    </Stack>
  )
}
