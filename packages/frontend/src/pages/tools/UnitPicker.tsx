import { useState } from 'react'
import { Box, Button, Chip, Stack, TextField, Typography } from '@mui/material'
import type { RaceType } from 'game-api-microservice/src/types/Race'
import FleetUnitTile from '../../components/dialogs/FleetUnitTile'
import { useTranslations } from '../../store/TranslationContext'
import { maxSimulationUnits, setAmount, type Commander } from './scenario'

const categories = [
  ['TROOP', 'NAV_BAR_TROOPS'],
  ['SPACESHIP', 'NAV_BAR_SHIPS'],
  ['DEFENSE', 'NAV_BAR_DEFENSES']
] as const
type Category = (typeof categories)[number][0]

export default function UnitPicker({
  player,
  race,
  change
}: {
  player: Commander
  race: RaceType
  change: (army: Commander['army']) => void
}) {
  const { translate: t } = useTranslations()
  const catalog = race.units.filter(
    (u) => !u.isSpecial && (!player.landing || u.type !== 'DEFENSE')
  )
  const [category, select] = useState<Category>(() =>
    catalog.some((u) => u.type === 'TROOP') ? 'TROOP' : (catalog[0]?.type ?? 'TROOP')
  )
  const entries = catalog.filter((u) => u.type === category)
  const amount = (name: string) =>
    player.army.find((e) => !e.custom && e.unit.name === name)?.amount ?? 0
  return (
    <Stack spacing={2}>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        {categories
          .filter(([type]) => !player.landing || type !== 'DEFENSE')
          .map(([type, key]) => {
            const count = catalog
              .filter((u) => u.type === type)
              .reduce((sum, u) => sum + amount(u.name), 0)
            return (
              <Button
                size="small"
                key={type}
                variant={category === type ? 'contained' : 'outlined'}
                aria-pressed={category === type}
                onClick={() => select(type)}
              >
                {t(key)}
                {count > 0 ? ' · ' + count : ''}
              </Button>
            )
          })}
      </Box>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        {!entries.length && (
          <Typography variant="body2" color="text.secondary">
            {t('SIM_EMPTY_CATEGORY')}
          </Typography>
        )}
        {entries.map((unit) => {
          const n = amount(unit.name)
          const update = (value: number) => change(setAmount(player, unit, value))
          return (
            <Stack spacing={1} key={unit.name} sx={{ width: 144, alignItems: 'center' }}>
              <FleetUnitTile
                unit={unit}
                amount={n}
                selected={n > 0}
                isAvailable
                onClick={() => update(n ? 0 : 1)}
              />
              {unit.isHero ? (
                <Chip label={t('SIM_HERO')} color={n ? 'primary' : 'default'} variant="outlined" />
              ) : (
                <TextField
                  type="number"
                  size="small"
                  label={t('SIM_AMOUNT')}
                  placeholder="0"
                  value={n || ''}
                  slotProps={{
                    htmlInput: {
                      min: 0,
                      max: maxSimulationUnits,
                      'aria-label': t('SIM_AMOUNT') + ' · ' + t(unit.name)
                    }
                  }}
                  onChange={(e) => update(+e.target.value)}
                />
              )}
            </Stack>
          )
        })}
      </Box>
    </Stack>
  )
}
