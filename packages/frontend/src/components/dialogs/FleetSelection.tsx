import validFleetAmount from '../../utils/validFleetAmount'
import { Stack, TextField, Typography, ButtonBase } from '@mui/material'
import type { FleetUnitsType } from 'game-api-microservice/src/types/Fleets'
import UnitCard from '../unit-card/UnitCard'
import { useTranslations } from '../../store/TranslationContext'

type Props = {
  chosen: FleetUnitsType[]
  amounts: Record<string, string>
  disabled: boolean
  onRemove: (name: string) => void
  onAmount: (name: string, value: string) => void
}

export default function FleetSelection({ chosen, amounts, disabled, onRemove, onAmount }: Props) {
  const { translate: t } = useTranslations()
  return (
    <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap' }}>
      {chosen.map(({ unit, amount }) => {
        const value = amounts[unit.name]
        const valid = validFleetAmount(value, amount)
        return (
          <Stack key={unit.name} spacing={1.5} sx={{ width: 126 }}>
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
                height={120}
                width={120}
                isAvailable={valid}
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
                '& input': { textAlign: 'center' }
              }}
            />
          </Stack>
        )
      })}
    </Stack>
  )
}
