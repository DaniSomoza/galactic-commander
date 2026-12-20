import { Button, InputAdornment } from '@mui/material'
import { useTranslations } from '../../store/TranslationContext'

type Props = { name: string; disabled: boolean; onClick: () => void }
export default function FleetMaxButton({ name, disabled, onClick }: Props) {
  const { translate: t } = useTranslations()
  return (
    <InputAdornment position="start" sx={{ mr: 0.5 }}>
      <Button
        size="small"
        sx={{ minWidth: 0, px: 0.5 }}
        disabled={disabled}
        aria-label={t('FLEET_MAX_FOR', name)}
        onClick={onClick}
      >
        {t('FLEET_MAX')}
      </Button>
    </InputAdornment>
  )
}
