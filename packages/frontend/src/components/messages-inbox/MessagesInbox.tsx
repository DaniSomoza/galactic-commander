import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import Badge from '@mui/material/Badge'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'
import EmailIcon from '@mui/icons-material/Email'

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
      <Typography variant="body2" color="text.secondary" textAlign={'center'} padding={2}>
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
              {message.type === 'EXPLORATION_REPORT_MESSAGE' ? (
                <TravelExploreIcon />
              ) : (
                <EmailIcon />
              )}
            </Badge>
          </ListItemIcon>

          <ListItemText
            primary={getMessageTitle(message, translate)}
            secondary={formatTimestamp(message.createdAt)}
            primaryTypographyProps={{
              fontWeight: message.isRead ? 400 : 700,
              fontSize: 14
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
  if (message.type === 'EXPLORATION_REPORT_MESSAGE') {
    return translate(
      'EXPLORATION_REPORT_INBOX_TITLE',
      formatCoordinatesLabel(message.data.planet.coordinates)
    )
  }

  return translate(message.type)
}
