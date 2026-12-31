import { PropsWithChildren, useCallback, useState } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'

import { NavigationMenuContext } from './NavigationMenuContext'

function NavigationMenuProvider({ children }: PropsWithChildren) {
  const theme = useTheme()
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'), { defaultMatches: true })
  const [isMenuAvailable, setIsMenuAvailable] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [messagesSlot, setMessagesSlot] = useState<HTMLElement | null>(null)

  const registerMenu = useCallback(() => {
    setIsMenuAvailable(true)
    return () => {
      setIsMenuAvailable(false)
      setIsOpen(false)
    }
  }, [])

  const value = {
    isSmallScreen: !isDesktop,
    isMenuAvailable,
    registerMenu,
    isMenuOpen: isDesktop || isOpen,
    toggleMenu: () => setIsOpen((wasOpen) => !wasOpen),
    closeMenu: () => setIsOpen(false),
    messagesSlot,
    setMessagesSlot
  }

  return <NavigationMenuContext.Provider value={value}>{children}</NavigationMenuContext.Provider>
}

export default NavigationMenuProvider
