import { ButtonBase } from '@mui/material'
import { FleetUnitsType } from 'game-api-microservice/src/types/Fleets'
import UnitCard from '../unit-card/UnitCard'
import { useTranslations } from '../../store/TranslationContext'

type Props = FleetUnitsType & {
  selected: boolean
  onClick: () => void
  disabled?: boolean
  isAvailable?: boolean
  isCaptured?: boolean
}
export default function FleetUnitTile({
  unit,
  amount,
  selected,
  onClick,
  disabled,
  isAvailable = amount > 0,
  isCaptured
}: Props) {
  const { translate } = useTranslations()
  return (
    <ButtonBase
      component="div"
      role="button"
      disabled={disabled}
      aria-pressed={selected}
      aria-label={translate(unit.name)}
      onClick={onClick}
      sx={{
        border: 2,
        borderRadius: 1,
        borderColor: selected ? 'primary.main' : 'transparent',
        '&:hover': { borderColor: 'primary.light' },
        '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: 2 }
      }}
    >
      <UnitCard
        unit={unit}
        amount={amount}
        height={140}
        width={140}
        isAvailable={isAvailable}
        isCaptured={isCaptured}
      />
    </ButtonBase>
  )
}
