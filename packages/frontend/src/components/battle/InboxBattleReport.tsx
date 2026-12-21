import { useEffect, useState } from 'react'
import { Alert, LinearProgress } from '@mui/material'
import type { PublicBattleReport } from 'game-engine/src/domain/combat/resolveBattle'
import { getBattleReport } from '../../endpoints/game/messagesEndpoints'
import { useTranslations } from '../../store/TranslationContext'
import BattleSummary from './BattleSummary'

export default function InboxBattleReport({
  universeName,
  reportId
}: {
  universeName: string
  reportId: string
}) {
  const [report, setReport] = useState<PublicBattleReport | null>()
  const { translate } = useTranslations()
  useEffect(() => {
    const controller = new AbortController()
    getBattleReport(universeName, reportId, controller.signal)
      .then(setReport)
      .catch(() => {
        if (!controller.signal.aborted) {
          setReport(null)
        }
      })
    return () => controller.abort()
  }, [universeName, reportId])
  if (report === null) {
    return <Alert severity="error">{translate('SIM_REPORT_ERROR')}</Alert>
  }
  return report ? <BattleSummary report={report} /> : <LinearProgress />
}
