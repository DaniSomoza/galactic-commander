import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import Badge from '@mui/material/Badge'
import IconButton from '@mui/material/IconButton'
import Tooltip from '@mui/material/Tooltip'
import MailIcon from '@mui/icons-material/Mail'

import { GAME_MESSAGES_PATH } from '../../routes/routes'
import { useMessages } from '../../store/MessagesContext'
import { useNavigationMenu } from '../../store/NavigationMenuContext'
import { useTranslations } from '../../store/TranslationContext'

// Link to the inbox with the unread messages. It is shown in the header, but it belongs to the pages
// of the game: the header has neither the router nor the messages of the player.
function MessagesButton() {
  const { translate } = useTranslations()
  const { unreadMessages } = useMessages()
  const { messagesSlot, closeMenu } = useNavigationMenu()

  if (!messagesSlot) {
    return null
  }

  const title = translate('HEADER_MESSAGES_TOOLTIP')
  const unread = translate('NAV_BAR_UNREAD_MESSAGES', unreadMessages)

  return createPortal(
    <Tooltip title={title} arrow>
      <IconButton
        component={Link}
        to={`/${GAME_MESSAGES_PATH}`}
        onClick={closeMenu}
        size="medium"
        aria-label={`${title} (${unread})`}
        color="inherit"
      >
        <Badge badgeContent={unreadMessages} color="info" max={99}>
          <MailIcon fontSize="small" />
        </Badge>
      </IconButton>
    </Tooltip>,
    messagesSlot
  )
}

export default MessagesButton
