import { useState } from 'react'
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography
} from '@mui/material'
import DeleteOutline from '@mui/icons-material/Delete'
import { roles, type Role } from 'game-engine/src/domain/combat/combat'
import { bonusTypes } from 'game-engine/src/domain/bonus/computedBonus'
import type { IBonus } from 'game-engine/src/domain/types/IBonus'
import type { RaceType } from 'game-api-microservice/src/types/Race'
import { useTranslations } from '../../store/TranslationContext'
import getImage from '../../utils/getImage'
import UnitPicker from './UnitPicker'
import { customUnit, totalBonuses, type Commander } from './scenario'

const keys = (Object.keys(bonusTypes) as (keyof IBonus)[]).filter((k) =>
  /_(ATTACK|HEALTH|HULL|SHIELD|SHIELD_PIERCING|SHIELD_REGENERATION|HEALTH_REGENERATION|HULL_REGENERATION)_BONUS$/.test(
    k
  )
)
const row = { display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }
type Props = {
  player: Commander
  races: RaceType[]
  change: (p: Commander) => void
  remove: () => void
}
export default function CommanderEditor({ player: p, races, change, remove }: Props) {
  const { translate: t } = useTranslations()
  const [compact, setCompact] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const race = races.find((r) => r.name === p.race) ?? races[0]
  const totals = Object.entries(totalBonuses(p, race))
  function update(patch: Partial<Commander>) {
    change({ ...p, ...patch })
  }
  function edit(i: number, patch: Partial<Commander['army'][number]>) {
    update({ army: p.army.map((u, j) => (j === i ? { ...u, ...patch } : u)) })
  }
  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Stack spacing={2}>
        <Box sx={row}>
          <TextField
            size="small"
            label={t('SIM_PLAYER')}
            value={p.name}
            onChange={(e) => update({ name: e.target.value })}
            sx={{ width: 150 }}
          />
          <Avatar src={getImage(race.name)} alt={t(race.name)}>
            {t(race.name)[0]}
          </Avatar>
          <TextField
            select
            size="small"
            label={t('SIM_RACE')}
            value={race.name}
            sx={{ minWidth: 140 }}
            onChange={(e) => update({ race: e.target.value, army: p.army.filter((u) => u.custom) })}
          >
            {races.map((r) => (
              <MenuItem key={r.name} value={r.name}>
                {t(r.name)}
              </MenuItem>
            ))}
          </TextField>
          <Button
            sx={{ ml: 'auto' }}
            size="small"
            aria-expanded={!compact}
            onClick={() => setCompact(!compact)}
          >
            {t(compact ? 'SIM_EDIT' : 'SIM_FOLD')}
          </Button>
          <IconButton aria-label={t('SIM_REMOVE_PLAYER')} onClick={remove}>
            <DeleteOutline />
          </IconButton>
        </Box>
        {compact ? (
          <Box sx={row}>
            {p.army.map(({ unit, amount, custom }, i) => (
              <Chip
                key={i}
                avatar={custom ? undefined : <Avatar src={getImage(unit.name)} />}
                label={(custom ? unit.name : t(unit.name)) + ' × ' + amount}
              />
            ))}
            {!p.army.length && <Typography variant="body2">{t('SIM_EMPTY_ARMY')}</Typography>}
          </Box>
        ) : (
          <UnitPicker key={race.name} player={p} race={race} change={(army) => update({ army })} />
        )}
        <Box sx={{ ...row, borderTop: 1, borderColor: 'divider', pt: 2 }}>
          <Typography variant="subtitle2">{t('SIM_TOTAL')}</Typography>
          {totals.map(([key, value]) => (
            <Chip
              key={key}
              size="small"
              color="primary"
              variant="outlined"
              label={t(key, Number(value))}
            />
          ))}
          {!totals.length && (
            <Typography variant="body2" color="text.secondary">
              —
            </Typography>
          )}
        </Box>
        {!compact && (
          <Stack spacing={2}>
            <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
              <summary style={{ cursor: 'pointer' }}>
                {t('SIM_BONUS')} · {Object.values(p.extra).filter(Boolean).length}
              </summary>
              <Box sx={{ ...row, mt: 2 }}>
                {expanded &&
                  keys.map((k) =>
                    bonusTypes[k] === 'ACTIVATABLE_BONUS_TYPE' ? (
                      <FormControlLabel
                        key={k}
                        control={
                          <Checkbox
                            checked={!!p.extra[k]}
                            onChange={(e) =>
                              update({ extra: { ...p.extra, [k]: e.target.checked } })
                            }
                          />
                        }
                        label={t(k)}
                      />
                    ) : (
                      <TextField
                        key={k}
                        size="small"
                        type="number"
                        sx={{ width: 235 }}
                        label={t(k, '').replace('+%', '').replace('%', '') + ' (%)'}
                        value={p.extra[k] ?? ''}
                        placeholder="0"
                        slotProps={{ htmlInput: { min: 0, max: 10000 } }}
                        onChange={(e) =>
                          update({
                            extra: {
                              ...p.extra,
                              [k]: Math.max(0, Math.min(10000, Math.floor(+e.target.value)))
                            }
                          })
                        }
                      />
                    )
                  )}
              </Box>
            </details>
            <Button
              sx={{ alignSelf: 'flex-start' }}
              variant="outlined"
              onClick={() => update({ army: [...p.army, customUnit()] })}
            >
              + {t('SIM_CUSTOM')}
            </Button>
            {p.army.map(
              ({ unit, amount, custom }, i) =>
                custom && (
                  <Box key={i} sx={{ ...row, borderTop: 1, borderColor: 'divider', pt: 2 }}>
                    <TextField
                      size="small"
                      label={t('SIM_UNIT')}
                      value={unit.name}
                      onChange={(e) => edit(i, { unit: { ...unit, name: e.target.value } })}
                    />
                    <TextField
                      size="small"
                      select
                      label={t('SIM_ROLE')}
                      value={unit.role}
                      sx={{ minWidth: 145 }}
                      onChange={(e) => edit(i, { unit: { ...unit, role: e.target.value as Role } })}
                    >
                      {roles
                        .filter((k) => !p.landing || (k !== 'ground' && k !== 'orbital'))
                        .map((k) => (
                          <MenuItem key={k} value={k}>
                            {t('SIM_' + k)}
                          </MenuItem>
                        ))}
                    </TextField>
                    <TextField
                      size="small"
                      type="number"
                      label={t('SIM_AMOUNT')}
                      value={amount || ''}
                      sx={{ width: 112 }}
                      onChange={(e) => edit(i, { amount: +e.target.value })}
                    />
                    <IconButton
                      aria-label={t('SIM_REMOVE')}
                      onClick={() => update({ army: p.army.filter((_, j) => i !== j) })}
                    >
                      <DeleteOutline />
                    </IconButton>

                    <Box sx={{ ...row, width: '100%' }}>
                      {(['attack', 'shield', 'health', 'cost'] as const).map((k) => (
                        <TextField
                          key={k}
                          size="small"
                          type="number"
                          label={t('SIM_' + k.toUpperCase())}
                          value={unit[k]}
                          sx={{ width: 108 }}
                          onChange={(e) => edit(i, { unit: { ...unit, [k]: +e.target.value } })}
                        />
                      ))}
                      {(['piercing', 'airborne', 'organic', 'invisible'] as const).map((k) => (
                        <FormControlLabel
                          key={k}
                          control={
                            <Checkbox
                              checked={unit[k]}
                              onChange={(e) =>
                                edit(i, { unit: { ...unit, [k]: e.target.checked } })
                              }
                            />
                          }
                          label={t('SIM_' + k)}
                        />
                      ))}
                    </Box>
                  </Box>
                )
            )}
          </Stack>
        )}
      </Stack>
    </Paper>
  )
}
