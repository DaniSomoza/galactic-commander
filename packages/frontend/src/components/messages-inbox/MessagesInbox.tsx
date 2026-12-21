import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import Badge from '@mui/material/Badge'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'
import EmailIcon from '@mui/icons-material/Email'
import ReportProblemIcon from '@mui/icons-material/ReportProblem'

import { MessageType } from 'game-api-microservice/src/types/Message'

import { useTranslations } from '../../store/TranslationContext'
import formatCoordinatesLabel from '../../utils/formatPlanetCoordinates'
import formatTimestamp from '../../utils/formatTimestamp'

type MessagesInboxProps = {
  messages: MessageType[]
  selectedMessageId?: string
  onSelectMessage: (message: MessageType) => void
}

function MessagesInbox({ messages, selectedMessageId, onSelectMessage }: MessagesInboxProps) {
  const { translate } = useTranslations()

  if (messages.length === 0) {
    return (
      <Typography
        variant="body2"
        sx={{
          color: 'text.secondary',
          textAlign: 'center',
          padding: 2
        }}
      >
        {translate('MESSAGES_EMPTY_INBOX')}
      </Typography>
    )
  }

  return (
    <List disablePadding aria-label={translate('MESSAGES_INBOX_TITLE')}>
      {messages.map((message) => (
        <ListItemButton
          key={message.messageId}
          selected={message.messageId === selectedMessageId}
          onClick={() => onSelectMessage(message)}
          divider
        >
          <ListItemIcon>
            <Badge color="primary" variant="dot" invisible={message.isRead}>
              <MessageIcon message={message} />
            </Badge>
          </ListItemIcon>

          <ListItemText
            primary={getMessageTitle(message, translate)}
            secondary={formatTimestamp(message.createdAt)}
            slotProps={{
              primary: {
                sx: {
                  fontWeight: message.isRead ? 400 : 700,
                  fontSize: 14
                }
              }
            }}
          />
        </ListItemButton>
      ))}
    </List>
  )
}

export default MessagesInbox

function getMessageTitle(
  message: MessageType,
  translate: (tag: string, ...args: (string | number)[]) => string
): string {
  if (message.type === 'BATTLE_REPORT_MESSAGE') {
    return translate('SIM_REPORT') + ' · ' + message.data.planet
  }
  if (message.type === 'EXPLORATION_REPORT_MESSAGE') {
    return translate(
      'EXPLORATION_REPORT_INBOX_TITLE',
      formatCoordinatesLabel(message.data.planet.coordinates)
    )
  }

  if (message.type === 'FLEET_ERROR_MESSAGE') {
    const { toPlanetCoordinates } = message.data
    return translate(
      message.data.fleetType === 'COLONIZE_FLEET_TYPE'
        ? 'COLONIZE_FAILED'
        : 'FLEET_ERROR_INBOX_TITLE',
      toPlanetCoordinates ? formatCoordinatesLabel(toPlanetCoordinates) : '?'
    )
  }

  return translate((message as MessageType).type)
}

function MessageIcon({ message }: { message: MessageType }) {
  if (message.type === 'EXPLORATION_REPORT_MESSAGE') {
    return <TravelExploreIcon />
  }

  if (message.type === 'FLEET_ERROR_MESSAGE') {
    return <ReportProblemIcon color="error" />
  }

  return <EmailIcon />
}
