import { useState } from 'react'
import {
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
import { addUnit, type Commander } from './scenario'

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
  const [expanded, setExpanded] = useState(false)
  const race = races.find((r) => r.name === p.race) ?? races[0]
  const catalog = race.units.filter(
    (u) => !u.isSpecial && !p.army.some((e) => !e.custom && e.unit.name === u.name)
  )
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
          <TextField
            size="small"
            label={t('SIM_SIDE')}
            value={p.side}
            onChange={(e) => update({ side: e.target.value })}
            sx={{ width: 100 }}
          />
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
          <FormControlLabel
            control={
              <Checkbox
                checked={p.landing}
                onChange={(e) => update({ landing: e.target.checked })}
              />
            }
            label={t('SIM_LANDING')}
          />
          <IconButton aria-label={t('SIM_REMOVE_PLAYER')} onClick={remove} sx={{ ml: 'auto' }}>
            <DeleteOutline />
          </IconButton>
        </Box>
        <Box sx={row}>
          {Object.entries(race.bonus ?? {})
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <Chip key={k} label={t(k, Number(v))} size="small" />
            ))}
        </Box>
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
                        onChange={(e) => update({ extra: { ...p.extra, [k]: e.target.checked } })}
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
        <Box sx={row}>
          <TextField
            select
            size="small"
            label={t('SIM_ADD_UNIT')}
            value=""
            sx={{ minWidth: 210, flex: 1 }}
            disabled={!catalog.length}
            onChange={(e) => update({ army: addUnit(p, race, e.target.value) })}
          >
            {catalog.map((u) => (
              <MenuItem key={u.name} value={u.name}>
                <img
                  src={getImage(u.name)}
                  width="40"
                  height="40"
                  alt=""
                  style={{ marginRight: 10 }}
                />
                {t(u.name)}
              </MenuItem>
            ))}
          </TextField>
          <Button variant="outlined" onClick={() => update({ army: addUnit(p, race) })}>
            + {t('SIM_CUSTOM')}
          </Button>
        </Box>
        {p.army.map(({ unit, amount, custom }, i) => (
          <Box key={i} sx={{ ...row, borderTop: 1, borderColor: 'divider', pt: 2 }}>
            {custom ? (
              <>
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
                  {roles.map((k) => (
                    <MenuItem key={k} value={k}>
                      {t('SIM_' + k)}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            ) : (
              <>
                <img
                  width={58}
                  height={58}
                  alt=""
                  src={getImage(unit.name)}
                  style={{ borderRadius: 6 }}
                />
                <Box sx={{ flex: 1 }}>
                  <Typography>{t(unit.name)}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t('SIM_ATTACK')} {unit.attack} · {t('SIM_SHIELD')} {unit.shield} ·{' '}
                    {t('SIM_HEALTH')} {unit.health}
                  </Typography>
                </Box>
              </>
            )}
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
            {custom && (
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
                        onChange={(e) => edit(i, { unit: { ...unit, [k]: e.target.checked } })}
                      />
                    }
                    label={t('SIM_' + k)}
                  />
                ))}
              </Box>
            )}
          </Box>
        ))}
      </Stack>
    </Paper>
  )
}
