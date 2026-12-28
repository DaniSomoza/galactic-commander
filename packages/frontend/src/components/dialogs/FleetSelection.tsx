import FleetMaxButton from './FleetMaxButton'
import validFleetAmount from '../../utils/validFleetAmount'
import { Stack, TextField, Typography, ButtonBase } from '@mui/material'
import type { FleetUnitsType } from 'game-api-microservice/src/types/Fleets'
import type { PlayerType } from 'game-api-microservice/src/types/Player'
import isPlayerCapturedShip from '../../utils/isPlayerCapturedShip'
import UnitCard from '../unit-card/UnitCard'
import { useTranslations } from '../../store/TranslationContext'

type Props = {
  chosen: FleetUnitsType[]
  amounts: Record<string, string>
  player: PlayerType
  disabled: boolean
  onRemove: (name: string) => void
  onAmount: (name: string, value: string) => void
}

export default function FleetSelection({
  chosen,
  amounts,
  player,
  disabled,
  onRemove,
  onAmount
}: Props) {
  const { translate: t } = useTranslations()
  return (
    <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>
      {chosen.map(({ unit, amount }) => {
        const value = amounts[unit.name]
        const valid = validFleetAmount(value, amount)
        return (
          <Stack key={unit.name} spacing={1.5} sx={{ width: 146 }}>
            <ButtonBase
              component="div"
              role="button"
              aria-label={t('FLEET_REMOVE', t(unit.name))}
              disabled={disabled}
              onClick={() => onRemove(unit.name)}
              sx={{
                borderRadius: 1,
                '&:hover, &.Mui-focusVisible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main'
                }
              }}
            >
              <UnitCard
                unit={unit}
                amount={Number.isSafeInteger(Number(value)) ? Math.max(0, Number(value)) : 0}
                height={140}
                width={140}
                isAvailable={valid}
                isCaptured={isPlayerCapturedShip(unit, player)}
              />
            </ButtonBase>
            <TextField
              size="small"
              type="number"
              disabled={disabled}
              label={t('FLEET_QUANTITY')}
              value={value}
              error={!valid}
              slotProps={{
                input: {
                  startAdornment: (
                    <FleetMaxButton
                      name={t(unit.name)}
                      disabled={disabled}
                      onClick={() => onAmount(unit.name, String(amount))}
                    />
                  )
                },
                htmlInput: { 'aria-label': t(unit.name), min: 1, max: amount, step: 1 }
              }}
              onChange={(event) => onAmount(unit.name, event.target.value)}
              helperText={
                <Typography component="span" variant="caption">
                  {t('DEPLOY_AVAILABLE', amount)}
                </Typography>
              }
              sx={{
                '& .MuiFormHelperText-root': { mx: 0, textAlign: 'center' },
                '& input': { textAlign: 'center', px: 0 },
                '& .MuiInputBase-root': { pl: 0.5, pr: 0.5 }
              }}
            />
          </Stack>
        )
      })}
    </Stack>
  )
}
