import AllianceInvitation from '../../components/alliance/AllianceInvitation'
import InboxBattleReport from '../../components/battle/InboxBattleReport'
import { useCallback, useRef, useState } from 'react'
import Pagination from '@mui/material/Pagination'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Tooltip from '@mui/material/Tooltip'
import IconButton from '@mui/material/IconButton'
import Divider from '@mui/material/Divider'
import DeleteIcon from '@mui/icons-material/Delete'
import DoneAllIcon from '@mui/icons-material/DoneAll'

import {
  getMessagesResponseType,
  MESSAGES_PER_PAGE,
  MessageType
} from 'game-api-microservice/src/types/Message'

import { MESSAGES_POLLING_INTERVAL } from '../../constants'
import {
  deleteMessages,
  getMessages,
  markMessagesAsRead
} from '../../endpoints/game/messagesEndpoints'
import useVisiblePolling from '../../hooks/useVisiblePolling'
import { useMessages } from '../../store/MessagesContext'
import { useTranslations } from '../../store/TranslationContext'
import ConnectionError from '../../components/connection-error/ConnectionError'
import Loader from '../../components/loader/Loader'
import MessagesInbox from '../../components/messages-inbox/MessagesInbox'
import ExplorationReport from '../../components/exploration-report/ExplorationReport'
import ConquestMessage from '../../components/conquest/ConquestMessage'
import FleetErrorMessage from '../../components/fleet-error-message/FleetErrorMessage'

function GameMessagesPage() {
  const { translate } = useTranslations()
  const { unreadMessages, setUnreadMessages } = useMessages()

  // a new view with the same page reloads it
  const [view, setView] = useState({ page: 1 })
  const [inbox, setInbox] = useState<getMessagesResponseType>()
  const [selection, setSelection] = useState<MessageType>()
  const [hasError, setHasError] = useState(false)
  const [pendingUpdates, setPendingUpdates] = useState(0)
  const isUpdating = pendingUpdates > 0
  const lastUpdate = useRef<Promise<unknown>>(Promise.resolve())
  // messages read or deleted by the player since the page was opened
  const changes = useRef(0)

  const loadPage = useCallback(
    async (signal: AbortSignal) => {
      try {
        let change: number
        let data: getMessagesResponseType
        // An answer older than a change of the player would undo it, so the page is requested again.
        do {
          change = changes.current
          data = (await getMessages(view.page, signal)).data
        } while (change !== changes.current && !signal.aborted)

        if (signal.aborted) {
          return
        }
        setHasError(false)
        setUnreadMessages(data.unreadMessages)
        setInbox(data)
        // The page does not exist any more: its messages were deleted, maybe in another tab.
        if (view.page > data.pages) {
          setSelection(undefined)
        }
        const lastPage = Math.max(1, data.pages)
        if (view.page > lastPage) {
          setView({ page: lastPage })
        }
      } catch {
        if (!signal.aborted) {
          setHasError(true)
        }
      }
    },
    [view, setUnreadMessages]
  )

  useVisiblePolling(loadPage, MESSAGES_POLLING_INTERVAL)

  function reload() {
    setView((view) => ({ ...view }))
  }

  function changePage(page: number) {
    setSelection(undefined)
    setView({ page })
  }

  // Each operation waits for the previous one, so the last answer always has the current counter.
  async function update(operation: () => ReturnType<typeof markMessagesAsRead>) {
    setPendingUpdates((pending) => pending + 1)
    const response = lastUpdate.current.then(operation)
    lastUpdate.current = response.catch(() => undefined)
    try {
      const { data } = await response
      changes.current++
      setUnreadMessages(data.unreadMessages)
      return true
    } catch {
      setHasError(true)
      return false
    } finally {
      setPendingUpdates((pending) => pending - 1)
    }
  }

  function showAsRead(isAffected: (message: MessageType) => boolean) {
    setInbox(
      (inbox) =>
        inbox && {
          ...inbox,
          messages: inbox.messages.map((message) =>
            isAffected(message) ? { ...message, isRead: true } : message
          )
        }
    )
  }

  function removeMessage(messageId: string) {
    setInbox((inbox) => {
      // an update of the page can already be without the message
      if (!inbox?.messages.some((message) => message.messageId === messageId)) {
        return inbox
      }
      const total = inbox.total - 1
      return {
        ...inbox,
        messages: inbox.messages.filter((message) => message.messageId !== messageId),
        total,
        pages: Math.ceil(total / MESSAGES_PER_PAGE)
      }
    })
  }

  async function selectMessage(message: MessageType) {
    setSelection(message)

    if (
      !message.isRead &&
      (await update(() => markMessagesAsRead({ messageIds: [message.messageId] })))
    ) {
      showAsRead(({ messageId }) => messageId === message.messageId)
    }
  }

  async function markAllMessagesAsRead() {
    if (await update(() => markMessagesAsRead({ all: true }))) {
      showAsRead(() => true)
    }
  }

  async function deleteSelectedMessage({ messageId }: MessageType) {
    const isPageEmpty = inbox?.messages.every((message) => message.messageId === messageId)

    if (await update(() => deleteMessages([messageId]))) {
      removeMessage(messageId)
      setSelection((selection) => (selection?.messageId === messageId ? undefined : selection))
      // The first message of the next page takes the free place. An empty page does not exist.
      setView(({ page }) => ({
        page: isPageEmpty && page === inbox?.page ? Math.max(1, page - 1) : page
      }))
    }
  }

  if (!inbox) {
    return hasError ? <ConnectionError onRetry={reload} /> : <Loader isLoading />
  }

  // The messages of another page are not the ones that were asked for.
  const messages = inbox.page === view.page ? inbox.messages : undefined
  // New messages can move the selected one to the next page while the player reads it.
  const selectedMessage =
    messages?.find(({ messageId }) => messageId === selection?.messageId) ?? selection

  return (
    <Stack sx={{ gap: 1 }}>
      {hasError && <ConnectionError onRetry={reload} />}
      {hasError && messages && (
        <Typography variant="body2" color="textSecondary" sx={{ textAlign: 'center' }}>
          {translate('MESSAGES_OUTDATED')}
        </Typography>
      )}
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
            {messages && (
              <MessagesInbox
                messages={messages}
                selectedMessageId={selectedMessage?.messageId}
                onSelectMessage={selectMessage}
              />
            )}
            {!messages && !hasError && <Loader isLoading />}
          </Box>

          {inbox.total > 0 && (
            <Stack sx={{ alignItems: 'center', gap: 0.5, paddingY: 1 }}>
              <Typography variant="caption" color="textSecondary">
                {translate('MESSAGES_PAGE', inbox.total, view.page, inbox.pages)}
              </Typography>
              {inbox.pages > 1 && (
                <Pagination
                  size="small"
                  siblingCount={0}
                  page={view.page}
                  count={inbox.pages}
                  onChange={(_event, page) => changePage(page)}
                />
              )}
            </Stack>
          )}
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
                        onClick={() => deleteSelectedMessage(selectedMessage)}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Box>

                {selectedMessage.type === 'ALLIANCE_INVITATION' && (
                  <AllianceInvitation
                    key={selectedMessage.messageId}
                    message={selectedMessage}
                    onAccepted={reload}
                  />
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
    </Stack>
  )
}

export default GameMessagesPage
