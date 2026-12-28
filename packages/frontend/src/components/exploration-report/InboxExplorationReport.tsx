import { useEffect, useState } from 'react'
import { Alert, LinearProgress } from '@mui/material'

import { ExplorationReportMessageDataType } from 'game-api-microservice/src/types/Message'

import { getMessage } from '../../endpoints/game/messagesEndpoints'
import { useTranslations } from '../../store/TranslationContext'
import ExplorationReport from './ExplorationReport'

function InboxExplorationReport({ messageId }: { messageId: string }) {
  const { translate } = useTranslations()
  const [report, setReport] = useState<ExplorationReportMessageDataType | null>()

  useEffect(() => {
    const controller = new AbortController()
    getMessage(messageId, controller.signal)
      .then(({ data: { message } }) =>
        setReport(message.type === 'EXPLORATION_REPORT_MESSAGE' ? message.data : null)
      )
      .catch(() => {
        if (!controller.signal.aborted) {
          setReport(null)
        }
      })
    return () => controller.abort()
  }, [messageId])

  if (report === null) {
    return <Alert severity="error">{translate('EXPLORATION_REPORT_ERROR')}</Alert>
  }
  return report ? <ExplorationReport report={report} /> : <LinearProgress />
}

export default InboxExplorationReport
