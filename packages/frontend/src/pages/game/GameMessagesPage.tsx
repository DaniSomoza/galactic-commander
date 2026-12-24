import AllianceInvitation from '../../components/alliance/AllianceInvitation'
import InboxBattleReport from '../../components/battle/InboxBattleReport'
import { useEffect, useState } from 'react'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Tooltip from '@mui/material/Tooltip'
import IconButton from '@mui/material/IconButton'
import Divider from '@mui/material/Divider'
import DeleteIcon from '@mui/icons-material/Delete'
import DoneAllIcon from '@mui/icons-material/DoneAll'

import { MessageType } from 'game-api-microservice/src/types/Message'

import { useMessages } from '../../store/MessagesContext'
import { useTranslations } from '../../store/TranslationContext'
import Loader from '../../components/loader/Loader'
import MessagesInbox from '../../components/messages-inbox/MessagesInbox'
import ExplorationReport from '../../components/exploration-report/ExplorationReport'
import ConquestMessage from '../../components/conquest/ConquestMessage'
import FleetErrorMessage from '../../components/fleet-error-message/FleetErrorMessage'

function GameMessagesPage() {
  const { translate } = useTranslations()
  const {
    messages,
    unreadMessages,
    isMessagesLoading,
    loadMessages,
    markMessagesAsRead,
    deleteMessages
  } = useMessages()

  const [selectedMessageId, setSelectedMessageId] = useState<string>()
  const [isUpdating, setIsUpdating] = useState(false)

  useEffect(() => {
    loadMessages()
  }, [loadMessages])

  const selectedMessage = messages.find(({ messageId }) => messageId === selectedMessageId)

  async function selectMessage(message: MessageType) {
    setSelectedMessageId(message.messageId)

    if (!message.isRead) {
      await markMessagesAsRead([message.messageId])
    }
  }

  async function deleteSelectedMessage() {
    if (selectedMessage) {
      setIsUpdating(true)
      await deleteMessages([selectedMessage.messageId])
      setSelectedMessageId(undefined)
      setIsUpdating(false)
    }
  }

  async function markAllMessagesAsRead() {
    setIsUpdating(true)
    const unreadMessageIds = messages
      .filter(({ isRead }) => !isRead)
      .map(({ messageId }) => messageId)
    await markMessagesAsRead(unreadMessageIds)
    setIsUpdating(false)
  }

  if (isMessagesLoading) {
    return <Loader isLoading />
  }

  return (
    <Stack
      direction={'row'}
      sx={{
        gap: 1,
        alignItems: 'flex-start'
      }}
    >
      {/* Inbox */}
      <Paper variant="outlined" sx={{ width: 260, flexShrink: 0 }}>
        <Stack
          direction={'row'}
          sx={{
            alignItems: 'center',
            padding: 1,
            paddingLeft: 2
          }}
        >
          <Typography
            variant="subtitle1"
            component="h2"
            sx={{
              flexGrow: 1
            }}
          >
            {translate('MESSAGES_INBOX_TITLE')} ({unreadMessages})
          </Typography>

          <Tooltip title={translate('MESSAGES_MARK_ALL_AS_READ')}>
            <span>
              <IconButton
                aria-label={translate('MESSAGES_MARK_ALL_AS_READ')}
                size="small"
                disabled={unreadMessages === 0 || isUpdating}
                onClick={markAllMessagesAsRead}
              >
                <DoneAllIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        <Divider />

        <Box
          sx={{
            maxHeight: '70vh',
            overflow: 'auto'
          }}
        >
          <MessagesInbox
            messages={messages}
            selectedMessageId={selectedMessageId}
            onSelectMessage={selectMessage}
          />
        </Box>
      </Paper>

      {/* Selected message */}
      <Paper variant="outlined" sx={{ flexGrow: 1, minWidth: 0 }}>
        <Box
          sx={{
            padding: 2,
            position: 'relative'
          }}
        >
          {selectedMessage ? (
            <>
              <Box
                sx={{
                  position: 'absolute',
                  top: 8,
                  right: 8
                }}
              >
                <Tooltip title={translate('MESSAGES_DELETE_MESSAGE')}>
                  <span>
                    <IconButton
                      aria-label={translate('MESSAGES_DELETE_MESSAGE')}
                      size="small"
                      disabled={isUpdating}
                      onClick={deleteSelectedMessage}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </Box>

              {selectedMessage.type === 'ALLIANCE_INVITATION' && (
                <AllianceInvitation key={selectedMessage.messageId} message={selectedMessage} />
              )}
              {selectedMessage.type === 'BATTLE_REPORT_MESSAGE' && (
                <>
                  {selectedMessage.data.resourcesLost !== undefined && (
                    <Typography>
                      {translate('ATTACK_RESOURCES_LOST', selectedMessage.data.resourcesLost)}
                    </Typography>
                  )}
                  {selectedMessage.data.loot?.map(({ origin, resources }, index) => (
                    <Typography key={index}>
                      {translate('ATTACK_LOOT', origin, resources)}
                    </Typography>
                  ))}
                  <InboxBattleReport
                    key={selectedMessage.messageId}
                    reportId={selectedMessage.data.reportId}
                  />
                </>
              )}
              {selectedMessage.type === 'EXPLORATION_REPORT_MESSAGE' && (
                <ExplorationReport report={selectedMessage.data} />
              )}

              {selectedMessage.type === 'CONQUEST_MESSAGE' && (
                <ConquestMessage conquest={selectedMessage.data} />
              )}

              {selectedMessage.type === 'FLEET_ERROR_MESSAGE' && (
                <FleetErrorMessage fleetError={selectedMessage.data} />
              )}
            </>
          ) : (
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                textAlign: 'center'
              }}
            >
              {translate('MESSAGES_SELECT_MESSAGE')}
            </Typography>
          )}
        </Box>
      </Paper>
    </Stack>
  )
}

export default GameMessagesPage
