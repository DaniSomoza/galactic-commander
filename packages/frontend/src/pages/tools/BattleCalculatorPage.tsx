import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Stack, Typography, Paper } from '@mui/material'
import { useGameInfo } from '../../store/GameInfoContext'
import { usePlayer } from '../../store/PlayerContext'
import { useTranslations } from '../../store/TranslationContext'
import BattleSummary from '../../components/battle/BattleSummary'
import CommanderEditor from './CommanderEditor'
import {
  commander,
  forcesFor,
  loadHistory,
  restoreSides,
  validScenario,
  type Commander,
  type Simulation
} from './scenario'

export default function BattleCalculator() {
  const { player } = usePlayer()
  const { races } = useGameInfo()
  if (!player || !races.length) {
    return null
  }
  const storage = 'battle.grouped.' + player.universeId + '.' + player.user.username
  return <Calculator key={storage} storage={storage} />
}

function Calculator({ storage }: { storage: string }) {
  const { races } = useGameInfo()
  const { translate: t } = useTranslations()
  const base = races.find((r) => r.units.some((u) => !u.isSpecial)) ?? races[0]
  const [sides, setSides] = useState(() =>
    [0, 1].map((i) => [commander(base, i, t('SIM_PLAYER') + ' ' + (i + 1))])
  )
  const players = sides.flat()
  const label = (index: number) => (index === 0 ? t('SIM_DEFENDER') : t('SIM_ATTACKER', index))
  const sideName = (id: string) => (/^([1-9]|1[0-2])$/.test(id) ? label(Number(id) - 1) : id)
  function changeSides(next: Commander[][]) {
    setResult(undefined)
    setSides(
      next.map((team, index) =>
        team.map((p) => ({ ...p, side: String(index + 1), landing: index !== 0 }))
      )
    )
  }
  function changeTeam(index: number, team: Commander[]) {
    changeSides(sides.map((s, i) => (i === index ? team : s)))
  }
  function newPlayer(index: number) {
    let n = 1
    while (players.some((p) => p.name.trim() === t('SIM_PLAYER') + ' ' + n)) {
      n++
    }
    return commander(base, index, t('SIM_PLAYER') + ' ' + n)
  }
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
  const valid =
    validScenario(players) &&
    players.every((p) => p.army.every(({ unit }) => unit.cost > 0)) &&
    sides.every((team) => team.length > 0) &&
    players.every((p) => races.some((r) => r.name === p.race))
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 1050, mx: 'auto', py: 3 }}>
      <Box>
        <Typography variant="h4">{t('NAV_BAR_BATTLE_SIMULATOR')}</Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          {t('SIM_HELP')}
        </Typography>
      </Box>
      <fieldset disabled={busy} inert={busy} style={{ display: 'contents' }}>
        {sides.map((team, index) => (
          <Paper
            key={index}
            component="section"
            aria-label={label(index)}
            variant="outlined"
            sx={{
              p: { xs: 1, sm: 2 },
              borderTop: 3,
              borderTopColor: index === 0 ? 'info.main' : 'warning.main'
            }}
          >
            <Stack spacing={2}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="h6" component="h2">
                  {label(index)}
                </Typography>
                {index > 0 && (
                  <Button
                    size="small"
                    color="inherit"
                    sx={{ ml: 'auto' }}
                    onClick={() => changeSides(sides.filter((_, i) => i !== index))}
                  >
                    {t('SIM_REMOVE_SIDE')}
                  </Button>
                )}
              </Box>
              {team.map((player, i) => (
                <CommanderEditor
                  key={i}
                  player={player}
                  races={races}
                  change={(p) =>
                    changeTeam(
                      index,
                      team.map((item, j) => (i === j ? p : item))
                    )
                  }
                  remove={() =>
                    changeTeam(
                      index,
                      team.filter((_, j) => i !== j)
                    )
                  }
                />
              ))}
              <Button
                variant="outlined"
                disabled={players.length >= 12}
                onClick={() => changeTeam(index, [...team, newPlayer(index)])}
              >
                + {t('SIM_ADD_PLAYER')}
              </Button>
            </Stack>
          </Paper>
        ))}
        <Button
          variant="outlined"
          color="warning"
          disabled={players.length >= 12 || sides.length >= 12}
          onClick={() => changeSides([...sides, [newPlayer(sides.length)]])}
        >
          + {t('SIM_ADD_SIDE')}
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
      {result && (
        <BattleSummary
          source={result}
          sideName={sideName}
          report={{ result, planet: '', observers: [], claims: [] }}
        />
      )}
      {history.length > 0 && (
        <Box>
          <Typography variant="h6">{t('SIM_HISTORY')}</Typography>
          {history.map((h) => (
            <Button
              key={h.time}
              disabled={busy}
              onClick={() => {
                setSides(restoreSides(h.players, races))
                setResult(h.result)
              }}
            >
              {new Date(h.time).toLocaleString()} ·{' '}
              {h.result.winner ? t('SIM_SIDE_WIN', sideName(h.result.winner)) : t('SIM_DRAW')}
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
