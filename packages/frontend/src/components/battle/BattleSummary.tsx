import {
  Box,
  Chip,
  Paper,
  Stack,
  Typography,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell
} from '@mui/material'
import type { BattleReport } from 'game-engine/src/domain/combat/resolveBattle'
import { useTranslations } from '../../store/TranslationContext'

export default function BattleSummary({
  report,
  sideName
}: {
  report: BattleReport
  sideName?: (id: string) => string
}) {
  const { translate: t } = useTranslations()
  const { players, stacks, rounds, winner, reason } = report.result
  return (
    <Stack spacing={2} aria-live="polite">
      <Paper
        variant="outlined"
        sx={{ p: 2, borderLeft: 4, borderColor: winner ? 'success.main' : 'warning.main' }}
      >
        <Typography variant="overline">{report.planet || t('SIM_RESULT')}</Typography>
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
      {players.map((p) => (
        <Paper variant="outlined" key={p.player} sx={{ p: 2 }}>
          <Typography variant="h6">
            {p.player} · {sideName ? sideName(p.side) : t('SIM_SIDE') + ' ' + p.side}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', my: 1 }}>
            {p.bonuses.flatMap((bonus, i) =>
              Object.entries(bonus)
                .filter(([, v]) => v)
                .map(([key, v]) => (
                  <Chip key={i + key} size="small" label={t(key, typeof v === 'number' ? v : '')} />
                ))
            )}
          </Box>
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['UNIT', 'BEFORE', 'ALIVE', 'KILLS', 'POINTS', 'ATTACK', 'SHIELD', 'HEALTH'].map(
                    (k) => (
                      <TableCell key={k}>{t('SIM_' + k)}</TableCell>
                    )
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {stacks.map(
                  (s, i) =>
                    s.player === p.player && (
                      <TableRow key={i}>
                        <TableCell>
                          {t(s.unit.name)}
                          <Typography variant="caption" sx={{ display: 'block' }}>
                            {t('SIM_' + s.unit.role)} · {s.source}{' '}
                            {(['piercing', 'airborne', 'organic', 'invisible'] as const)
                              .filter((k) => s.unit[k])
                              .map((k) => t('SIM_' + k))
                              .join(' · ')}
                          </Typography>
                        </TableCell>
                        {[
                          s.initial,
                          s.alive,
                          s.kills,
                          s.points,
                          s.unit.attack,
                          s.unit.shield,
                          s.unit.health
                        ].map((n, j) => (
                          <TableCell key={j}>{n.toLocaleString()}</TableCell>
                        ))}
                      </TableRow>
                    )
                )}
              </TableBody>
            </Table>
          </Box>
        </Paper>
      ))}
      {rounds.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2, overflowX: 'auto' }}>
          <details>
            <summary style={{ cursor: 'pointer' }}>
              {t('SIM_ROUNDS')} · {rounds[rounds.length - 1].turn}
            </summary>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['TURN', 'DAMAGE', 'ABSORBED', 'RECOVER', 'LOST', 'CASUALTIES'].map((k) => (
                    <TableCell key={k}>{t('SIM_' + k)}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rounds.map((r) => (
                  <TableRow key={r.turn}>
                    {[r.turn, r.damage, r.absorbed, r.recovered, r.lost].map((v, i) => (
                      <TableCell key={i}>{v.toLocaleString()}</TableCell>
                    ))}
                    <TableCell>
                      {Object.entries(r.casualties)
                        .map(
                          ([i, n]) =>
                            stacks[+i].player + ' · ' + t(stacks[+i].unit.name) + ' × ' + n
                        )
                        .join(', ') || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </details>
        </Paper>
      )}
    </Stack>
  )
}
