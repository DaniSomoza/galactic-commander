import { createContext, useContext } from 'react'

type NavigationMenuContextValue = {
  // On a small screen the menu is over the page, and a button of the header opens and closes it.
  isSmallScreen: boolean
  // Only the pages of the game have the menu, not the login or the creation of the player.
  isMenuAvailable: boolean
  // Effect of the menu: it is available while it is mounted, and it is closed when it goes away.
  registerMenu: () => () => void
  isMenuOpen: boolean
  toggleMenu: () => void
  closeMenu: () => void
  // Place of the header for the button of the messages, see MessagesButton.
  messagesSlot: HTMLElement | null
  setMessagesSlot: (slot: HTMLElement | null) => void
}

export const NavigationMenuContext = createContext<NavigationMenuContextValue | null>(null)

export function useNavigationMenu() {
  const context = useContext(NavigationMenuContext)

  if (!context) {
    throw new Error('useNavigationMenu should be used within a NavigationMenuProvider')
  }

  return context
}
