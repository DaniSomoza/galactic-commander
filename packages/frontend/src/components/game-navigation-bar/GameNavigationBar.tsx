import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import Drawer from '@mui/material/Drawer'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Divider from '@mui/material/Divider'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import Badge from '@mui/material/Badge'
import DashboardIcon from '@mui/icons-material/Dashboard'
import TravelExploreIcon from '@mui/icons-material/TravelExplore'
import PublicIcon from '@mui/icons-material/Public'
import ScienceRoundedIcon from '@mui/icons-material/ScienceRounded'
import GroupIcon from '@mui/icons-material/Group'
import RocketIcon from '@mui/icons-material/Rocket'
import FortIcon from '@mui/icons-material/Fort'
import FlightTakeoffRoundedIcon from '@mui/icons-material/FlightTakeoffRounded'
import CorporateFareIcon from '@mui/icons-material/CorporateFare'
import EmailIcon from '@mui/icons-material/Email'
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents'
import CampaignIcon from '@mui/icons-material/Campaign'
import GitHubIcon from '@mui/icons-material/GitHub'
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded'
import CalculateRoundedIcon from '@mui/icons-material/CalculateRounded'
import TerminalIcon from '@mui/icons-material/Terminal'
import MonitorHeartIcon from '@mui/icons-material/MonitorHeart'

import {
  GAME_ALLIANCE_PATH,
  GAME_DASHBOARD_PATH,
  GAME_DEFENSES_PATH,
  GAME_FLEETS_PATH,
  GAME_GALAXIES_PATH,
  GAME_MESSAGES_PATH,
  GAME_PLANETS_PATH,
  GAME_RANKING_PATH,
  GAME_RESEARCHES_PATH,
  GAME_SHIPS_PATH,
  GAME_TROOPS_PATH,
  GAME_SETTINGS_PATH,
  GAME_BATTLE_CALCULATOR_PATH,
  GAME_TASKS_PATH,
  GAME_SERVER_STATUS_PATH,
  GAME_CHANGELOG_PATH
} from '../../routes/routes'
import { currentVersion } from '../../data/changelog'
import { useTranslations } from '../../store/TranslationContext'
import { useNavigationMenu } from '../../store/NavigationMenuContext'
import { useMessages } from '../../store/MessagesContext'
import { HEADER_HEIGHT } from '../../constants'

type GameNavigationBarProps = {
  drawerWidth: number
}

function GameNavigationBar({ drawerWidth }: GameNavigationBarProps) {
  const { translate } = useTranslations()
  const { unreadMessages } = useMessages()
  const navigate = useNavigate()
  const { isSmallScreen, isMenuOpen, closeMenu, registerMenu } = useNavigationMenu()

  useEffect(registerMenu, [registerMenu])

  return (
    <Drawer
      // persistent and not temporary: the button of the header has to work while the menu is open
      variant={isSmallScreen ? 'persistent' : 'permanent'}
      open={isMenuOpen}
      sx={{
        width: drawerWidth,
        flexShrink: 0,
        // below the header: with a margin the last sections are out of the screen, even with the scroll
        [`& .MuiDrawer-paper`]: {
          top: HEADER_HEIGHT,
          height: `calc(100% - ${HEADER_HEIGHT})`,
          width: drawerWidth,
          boxSizing: 'border-box',
          zIndex: (theme) => theme.zIndex.appBar - 1
        },
        [`& .MuiListItemIcon-root`]: { minWidth: 36 }
      }}
    >
      <List dense disablePadding onClick={closeMenu}>
        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_DASHBOARD_PATH)}>
            <ListItemIcon>
              <DashboardIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_DASHBOARD')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_RESEARCHES_PATH)}>
            <ListItemIcon>
              <ScienceRoundedIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_RESEARCHES')} />
          </ListItemButton>
        </ListItem>

        <Divider />

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_TROOPS_PATH)}>
            <ListItemIcon>
              <GroupIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_TROOPS')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_SHIPS_PATH)}>
            <ListItemIcon>
              <RocketIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_SHIPS')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_DEFENSES_PATH)}>
            <ListItemIcon>
              <FortIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_DEFENSES')} />
          </ListItemButton>
        </ListItem>

        <Divider />

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_GALAXIES_PATH)}>
            <ListItemIcon>
              <PublicIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_GALAXY')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_PLANETS_PATH)}>
            <ListItemIcon>
              <TravelExploreIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_PLANETS')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_FLEETS_PATH)}>
            <ListItemIcon>
              <FlightTakeoffRoundedIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_FLEETS')} />
          </ListItemButton>
        </ListItem>

        <Divider />

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_ALLIANCE_PATH)}>
            <ListItemIcon>
              <CorporateFareIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_ALLIANCE')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_MESSAGES_PATH)}>
            <ListItemIcon>
              <Badge
                badgeContent={unreadMessages}
                color="primary"
                max={99}
                aria-label={translate('NAV_BAR_UNREAD_MESSAGES', unreadMessages)}
              >
                <EmailIcon />
              </Badge>
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_MESSAGES')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_RANKING_PATH)}>
            <ListItemIcon>
              <EmojiEventsIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_RANKING')} />
          </ListItemButton>
        </ListItem>

        <Divider />

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_CHANGELOG_PATH)}>
            <ListItemIcon>
              <CampaignIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_CHANGELOG')} />
            <Paper variant="outlined">
              <Typography
                variant="caption"
                sx={{
                  fontSize: 12,
                  padding: 0.4,
                  paddingLeft: 0.8,
                  paddingRight: 0.8
                }}
              >
                {currentVersion}
              </Typography>
            </Paper>
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton
            onClick={() =>
              window.open('https://github.com/DaniSomoza/galactic-commander', '_blank')
            }
          >
            <ListItemIcon>
              <GitHubIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_CODE')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_TASKS_PATH)}>
            <ListItemIcon>
              <TerminalIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_GAME_LOG')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_SERVER_STATUS_PATH)}>
            <ListItemIcon>
              <MonitorHeartIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_SERVER_STATUS')} />
          </ListItemButton>
        </ListItem>

        <Divider />

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_SETTINGS_PATH)}>
            <ListItemIcon>
              <SettingsRoundedIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_SETTINGS')} />
          </ListItemButton>
        </ListItem>

        <ListItem disablePadding>
          <ListItemButton onClick={() => navigate(GAME_BATTLE_CALCULATOR_PATH)}>
            <ListItemIcon>
              <CalculateRoundedIcon />
            </ListItemIcon>
            <ListItemText primary={translate('NAV_BAR_BATTLE_SIMULATOR')} />
          </ListItemButton>
        </ListItem>
      </List>
    </Drawer>
  )
}

export default GameNavigationBar
