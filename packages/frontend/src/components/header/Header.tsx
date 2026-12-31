import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import Avatar from '@mui/material/Avatar'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import IconButton from '@mui/material/IconButton'
import NotificationsIcon from '@mui/icons-material/Notifications'
import Badge from '@mui/material/Badge'
import MailIcon from '@mui/icons-material/Mail'
import MenuIcon from '@mui/icons-material/Menu'
import CloseIcon from '@mui/icons-material/Close'

import ServerTimeLabel from '../server-time-label/ServerTimeLabel'
import { useAuthorization } from '../../store/AuthorizationContext'
import { useNavigationMenu } from '../../store/NavigationMenuContext'
import { useTranslations } from '../../store/TranslationContext'

function Header() {
  const { translate, language, setLanguage } = useTranslations()
  const { sessionToken, user } = useAuthorization()
  const { isSmallScreen, isMenuAvailable, isMenuOpen, toggleMenu } = useNavigationMenu()

  return (
    <AppBar position="fixed" component="header">
      <Toolbar>
        {isMenuAvailable && isSmallScreen && (
          <IconButton
            edge="start"
            onClick={toggleMenu}
            aria-label={translate(isMenuOpen ? 'HEADER_CLOSE_MENU' : 'HEADER_OPEN_MENU')}
            aria-expanded={isMenuOpen}
            color="inherit"
          >
            {isMenuOpen ? <CloseIcon /> : <MenuIcon />}
          </IconButton>
        )}

        <Box sx={{ flexGrow: 1 }}>
          {/* in a phone there is no space for the title and the buttons of the player */}
          <Typography
            variant="h6"
            component="div"
            sx={{ display: { xs: sessionToken ? 'none' : 'block', sm: 'block' } }}
          >
            Galactic Commander
          </Typography>
        </Box>

        <ServerTimeLabel />

        <Tooltip title={translate('HEADER_SELECT_LANGUAGE_TOOLTIP')} arrow>
          <IconButton
            onClick={() =>
              setLanguage((language) => (language === 'spanish' ? 'english' : 'spanish'))
            }
            size="medium"
            aria-label={translate('HEADER_SELECT_LANGUAGE_TOOLTIP')}
            color="inherit"
          >
            {language === 'spanish' ? (
              <img
                height={'24px'}
                width={'24px'}
                src="/languages/es.svg"
                alt="Icono del idioma español"
              />
            ) : (
              <img
                height={'24px'}
                width={'24px'}
                src="/languages/en.svg"
                alt="English language icon"
              />
            )}
          </IconButton>
        </Tooltip>

        {sessionToken && (
          <Stack
            spacing={1}
            direction="row"
            sx={{
              alignItems: 'center'
            }}
          >
            <Tooltip title={translate('HEADER_NOTIFICATIONS_TOOLTIP')} arrow>
              <IconButton
                size="medium"
                aria-label={translate('HEADER_NOTIFICATIONS_TOOLTIP')}
                color="inherit"
              >
                <Badge badgeContent={2} color="info">
                  <NotificationsIcon fontSize="small" />
                </Badge>
              </IconButton>
            </Tooltip>

            <Tooltip title={translate('HEADER_MESSAGES_TOOLTIP')} arrow>
              <IconButton
                size="medium"
                aria-label={translate('HEADER_MESSAGES_TOOLTIP')}
                color="inherit"
              >
                <Badge badgeContent={4} color="info">
                  <MailIcon fontSize="small" />
                </Badge>
              </IconButton>
            </Tooltip>

            {sessionToken && (
              <Stack
                direction={'row'}
                spacing={2}
                sx={{
                  flexGrow: 1,
                  paddingLeft: 2
                }}
              >
                {user ? (
                  <Tooltip title={`Logged as ${user.username}`} arrow>
                    <IconButton size="medium" aria-label="show 4 new mails" color="inherit">
                      <Avatar src="https://mui.com/static/images/avatar/1.jpg" />
                    </IconButton>
                  </Tooltip>
                ) : (
                  <Skeleton variant="circular" width={40} height={40} />
                )}
              </Stack>
            )}
          </Stack>
        )}
      </Toolbar>
    </AppBar>
  )
}

export default Header
