import getImage from '../../utils/getImage'
import { useState } from 'react'
import CapturedIcon from '../captured-icon/CapturedIcon'
import ImpactLog from './ImpactLog'
import { Button, Box, Chip, Paper, Stack, Typography } from '@mui/material'
import type { PublicBattleReport } from 'game-engine/src/domain/combat/resolveBattle'
import { getCapturedName } from 'game-engine/src/domain/units/capturedUnits'
import { useTranslations } from '../../store/TranslationContext'

export default function BattleSummary({
  report,
  sideName
}: {
  report: PublicBattleReport
  sideName?: (id: string) => string
}) {
  const [selected, setSelected] = useState<{ result: PublicBattleReport['result']; turn: number }>()
  const active = selected?.result === report.result ? selected.turn : undefined
  const { translate: t } = useTranslations()
  const { players, stacks, rounds, winner, reason, awards, captures } = report.result
  const hasRevivedShips = rounds.some((r) => r.regeneration.some(({ revived }) => revived))
  return (
    <Stack spacing={2} aria-live="polite" sx={{ overflowWrap: 'anywhere' }}>
      <Paper
        variant="outlined"
        sx={{ p: 2, borderLeft: 4, borderColor: winner ? 'success.main' : 'warning.main' }}
      >
        <Typography variant="overline">
          {t(report.planet || 'SIM_RESULT')}
          {report.coordinates &&
            ' · [' +
              [
                report.coordinates.galaxy,
                report.coordinates.sector,
                report.coordinates.system,
                report.coordinates.planet
              ].join(':') +
              ']'}
        </Typography>
        <Typography variant="h5">
          {winner
            ? sideName
              ? t('SIM_SIDE_WIN', sideName(winner))
              : t('SIM_WIN', winner)
            : t('SIM_DRAW') + ' · ' + t('SIM_' + reason)}
        </Typography>
        {report.claims.map((name) => (
          <Typography key={name}>{t('SIM_CLAIM', name)}</Typography>
        ))}
        {report.observers.length > 0 && (
          <Typography>
            {t('SIM_OBSERVERS')} ·{' '}
            {report.observers.map((o) => o.player + ' (' + t(o.probe) + ')').join(', ')}
          </Typography>
        )}
      </Paper>
      {players.map((p) => {
        const units = stacks.filter((s) => s.player === p.player)
        const sum = (key: 'initial' | 'alive' | 'kills' | 'points') =>
          units.reduce((n, s) => n + s[key], 0)
        const totals = {
          BEFORE: sum('initial'),
          ALIVE: sum('alive'),
          LOSSES: sum('initial') - sum('alive'),
          KILLS: sum('kills'),
          POINTS: sum('points')
        }
        const captured = captures.filter((c) => c.player === p.player)
        const credit = awards.filter((a) => a.player === p.player)
        return (
          <Paper variant="outlined" key={p.player} sx={{ p: 2 }}>
            <Typography variant="h6">
              {p.player} · {sideName ? sideName(p.side) : t('SIM_SIDE') + ' ' + p.side}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', my: 1 }}>
              {p.bonuses.flatMap((bonus, i) =>
                Object.entries(bonus)
                  .filter(([, v]) => v)
                  .map(([key, v]) => (
                    <Chip
                      key={i + key}
                      size="small"
                      label={t(key, typeof v === 'number' ? v : '')}
                    />
                  ))
              )}
            </Box>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                gap: 1,
                my: 2
              }}
            >
              {Object.entries(totals).map(([key, value]) => (
                <Box key={key}>
                  <Typography color="text.secondary" variant="body2">
                    {t('SIM_' + key)}
                  </Typography>
                  <Typography variant="h6" color={key === 'POINTS' ? 'primary.main' : undefined}>
                    {value.toLocaleString()}
                  </Typography>
                </Box>
              ))}
            </Box>
            {credit.length > 0 && (
              <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 1.5, mb: 2 }}>
                <Typography variant="subtitle2">{t('SIM_DESTROYED')}</Typography>
                {credit.map((a) => (
                  <Box
                    key={a.unit}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 1
                    }}
                  >
                    <Typography variant="body2">
                      {t(a.unit)}
                      {a.quantity != null && ' × ' + a.quantity.toLocaleString()}
                    </Typography>
                    <Typography variant="body2">
                      +{a.points.toLocaleString()} {t('SIM_POINTS')}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
            {captured.length > 0 && (
              <Box sx={{ border: 1, borderColor: 'warning.main', borderRadius: 1, p: 1.5, mb: 2 }}>
                <Typography variant="subtitle2">{t('SIM_CAPTURED')}</Typography>
                {captured.map(({ unit, amount }) => (
                  <Typography key={unit} variant="body2">
                    <CapturedIcon unitName={getCapturedName(unit)} /> {t(unit)} ×{' '}
                    {amount.toLocaleString()}
                  </Typography>
                ))}
              </Box>
            )}
            <Typography variant="subtitle2">{t('SIM_OWN')}</Typography>
            {units.map((s, i) => (
              <Box
                key={i}
                sx={{
                  borderTop: 1,
                  borderColor: 'divider',
                  py: 1,
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 1,
                  alignItems: 'center'
                }}
              >
                <Box
                  component="img"
                  loading="lazy"
                  src={getImage(s.unit.name)}
                  alt=""
                  sx={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 1 }}
                />
                <Box sx={{ flex: '1 1 180px' }}>
                  <Typography>
                    <CapturedIcon unitName={s.unit.name} /> {t(s.unit.name)}
                  </Typography>
                  {s.surface !== undefined && (
                    <Typography variant="caption">
                      {t('SURFACE')} {s.surface} · {t('ORBIT')} {s.orbit}
                    </Typography>
                  )}
                  <Typography variant="body2" color="text.secondary">
                    {[
                      t('SIM_' + s.unit.role),
                      ...(['piercing', 'airborne', 'organic', 'invisible'] as const)
                        .filter((k) => s.unit[k])
                        .map((k) => t('SIM_' + k))
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Typography>
                  <Typography variant="caption">
                    {(['attack', 'shield', 'health'] as const)
                      .map((k) => t('SIM_' + k.toUpperCase()) + ' ' + s.unit[k].toLocaleString())
                      .join(' · ')}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                  {Object.entries({
                    ALIVE: s.alive.toLocaleString() + ' / ' + s.initial.toLocaleString(),
                    KILLS: s.kills.toLocaleString(),
                    POINTS: s.points.toLocaleString()
                  }).map(([key, value]) => (
                    <Box key={key}>
                      <Typography variant="caption" color="text.secondary">
                        {t('SIM_' + key)}
                      </Typography>
                      <Typography>{value}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            ))}
          </Paper>
        )
      })}
      {rounds.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <details>
            <summary style={{ cursor: 'pointer' }}>
              {t('SIM_ROUNDS')} · {rounds.length}
            </summary>
            {hasRevivedShips && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {t('SIM_REVIVED_NOTE')}
              </Typography>
            )}
            {rounds.map((r) => (
              <Box
                key={r.turn}
                sx={{
                  mt: 2,
                  p: { xs: 1, sm: 2 },
                  border: 1,
                  borderRadius: 2,
                  borderColor: active === r.turn ? 'primary.main' : 'divider'
                }}
              >
                <Typography variant="h6" gutterBottom>
                  {t('SIM_TURN')} {r.turn}
                  {r.turn === 0 && ' · ' + t('SIM_VOLLEY')}
                </Typography>
                <Typography variant="body2">
                  {Object.entries(r.casualties)
                    .map(([index, n]) => {
                      const victim = stacks[Number(index)]
                      return t('SIM_LOSS', victim.player, n, t(victim.unit.name))
                    })
                    .join(' · ') || t('SIM_NO_LOSS')}
                </Typography>
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', my: 1.5 }}>
                  {Object.entries({
                    DAMAGE: r.damage,
                    ABSORBED: r.absorbed,
                    RECOVER: r.recovered,
                    LOST: r.lost
                  }).map(([key, n]) => (
                    <Box key={key}>
                      <Typography variant="caption" color="text.secondary">
                        {t('SIM_' + key)}
                      </Typography>
                      <Typography>{n.toLocaleString()}</Typography>
                    </Box>
                  ))}
                </Box>
                {r.regeneration.length > 0 && (
                  <details>
                    <summary>{t('SIM_RECOVER')}</summary>
                    {r.regeneration.map(({ group, shield, health, revived }) => (
                      <Typography key={group} variant="body2">
                        {stacks[group].player} · {t(stacks[group].unit.name)} · {t('SIM_SHIELD')} +
                        {shield} · {t('SIM_HEALTH')} +{health}
                        {!!revived && ' · ' + t('SIM_REVIVED', revived.toLocaleString())}
                      </Typography>
                    ))}
                  </details>
                )}
                {r.impacts > 0 && (
                  <Box>
                    <Button
                      size="small"
                      aria-expanded={active === r.turn}
                      onClick={() =>
                        setSelected(
                          active === r.turn ? undefined : { result: report.result, turn: r.turn }
                        )
                      }
                    >
                      {t(active === r.turn ? 'SIM_HIDE_HITS' : 'SIM_SHOW_HITS', r.impacts)}
                    </Button>
                    {active === r.turn && <ImpactLog result={report.result} round={r} />}
                  </Box>
                )}
              </Box>
            ))}
          </details>
        </Paper>
      )}
    </Stack>
  )
}
