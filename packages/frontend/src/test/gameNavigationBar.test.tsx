import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { vi } from 'vitest'

import GameNavigationBar from '../components/game-navigation-bar/GameNavigationBar'
import Header from '../components/header/Header'
import MessagesButton from '../components/messages-button/MessagesButton'
import NavigationMenuProvider from '../store/NavigationMenuProvider'
import { TranslationsProvider } from '../store/TranslationContext'

const messages = vi.hoisted(() => ({ unreadMessages: 0 }))
vi.mock('../store/MessagesContext', () => ({ useMessages: () => messages }))
vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'token' })
}))
vi.mock('../components/server-time-label/ServerTimeLabel', () => ({ default: () => null }))

const Address = () => <output>{useLocation().pathname}</output>

function renderMenu(isGamePage = true) {
  render(
    <MemoryRouter>
      <TranslationsProvider>
        <NavigationMenuProvider>
          <Header />
          {isGamePage && (
            <>
              <GameNavigationBar drawerWidth={200} />
              <MessagesButton />
            </>
          )}
          <Address />
        </NavigationMenuProvider>
      </TranslationsProvider>
    </MemoryRouter>
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  messages.unreadMessages = 0
})

it('shows only the sections with content', () => {
  renderMenu()

  expect(screen.getByText('Investigaciones')).toBeInTheDocument()
  expect(screen.getByText('Flotas')).toBeInTheDocument()
  expect(screen.getByText('Simular Batallas')).toBeInTheDocument()
  for (const section of ['Recursos', 'Especiales']) {
    expect(screen.queryByText(section)).not.toBeInTheDocument()
  }
})

it('is always open in a desktop, without the button', () => {
  renderMenu()

  expect(screen.getByText('Investigaciones')).toBeVisible()
  expect(screen.queryByLabelText('Abrir el menú')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Cerrar el menú')).not.toBeInTheDocument()
})

it('opens and closes with the button in a small screen, and closes after choosing a section', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {}
  }))
  renderMenu()
  const isOpen = () => screen.queryByLabelText('Cerrar el menú') !== null

  expect(isOpen()).toBe(false)
  expect(screen.getByText('Investigaciones')).not.toBeVisible()

  fireEvent.click(screen.getByLabelText('Abrir el menú'))
  expect(isOpen()).toBe(true)
  expect(screen.getByText('Investigaciones')).toBeVisible()

  fireEvent.click(screen.getByLabelText('Cerrar el menú'))
  expect(isOpen()).toBe(false)

  fireEvent.click(screen.getByLabelText('Abrir el menú'))
  fireEvent.click(screen.getByText('Investigaciones'))
  expect(isOpen()).toBe(false)
})

it.each([
  [0, ''],
  [3, '3'],
  [120, '99+']
])('shows the unread messages in the header, and opens the inbox: %s', (unread, badge) => {
  messages.unreadMessages = unread
  renderMenu()

  const link = within(screen.getByRole('banner')).getByRole('link', {
    name: `Mostrar mensajes (${unread} mensajes sin leer)`
  })
  expect(link.textContent).toBe(badge)
  // without messages there is no indicator
  expect(link.querySelector('.MuiBadge-invisible') !== null).toBe(unread === 0)

  fireEvent.click(link)
  expect(screen.getByRole('status')).toHaveTextContent('/messages')
})

it('does not show an indicator of notifications', () => {
  renderMenu()

  expect(screen.getByLabelText('Mostrar las notificaciones del juego')).toHaveTextContent(/^$/)
})

it('does not show the messages out of the pages of the game', () => {
  renderMenu(false)

  expect(screen.getByLabelText('Mostrar las notificaciones del juego')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /mensajes/ })).not.toBeInTheDocument()
})
