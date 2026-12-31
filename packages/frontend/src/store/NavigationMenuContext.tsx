import { createContext, PropsWithChildren, useContext, useState } from 'react'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'

type NavigationMenuContextValue = {
  // On a small screen the menu is over the page, and a button of the header opens and closes it.
  isSmallScreen: boolean
  isMenuOpen: boolean
  toggleMenu: () => void
  closeMenu: () => void
}

const NavigationMenuContext = createContext<NavigationMenuContextValue | null>(null)

export function NavigationMenuProvider({ children }: PropsWithChildren) {
  const theme = useTheme()
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'), { defaultMatches: true })
  const [isOpen, setIsOpen] = useState(false)

  const value = {
    isSmallScreen: !isDesktop,
    isMenuOpen: isDesktop || isOpen,
    toggleMenu: () => setIsOpen((wasOpen) => !wasOpen),
    closeMenu: () => setIsOpen(false)
  }

  return <NavigationMenuContext.Provider value={value}>{children}</NavigationMenuContext.Provider>
}

export function useNavigationMenu() {
  const context = useContext(NavigationMenuContext)

  if (!context) {
    throw new Error('useNavigationMenu should be used within a NavigationMenuProvider')
  }

  return context
}
