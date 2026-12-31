import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'

import GameNavigationBar from '../components/game-navigation-bar/GameNavigationBar'
import Header from '../components/header/Header'
import NavigationMenuProvider from '../store/NavigationMenuProvider'
import { TranslationsProvider } from '../store/TranslationContext'

vi.mock('../store/MessagesContext', () => ({ useMessages: () => ({ unreadMessages: 0 }) }))
vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'token' })
}))
vi.mock('../components/server-time-label/ServerTimeLabel', () => ({ default: () => null }))

function renderMenu() {
  render(
    <MemoryRouter>
      <TranslationsProvider>
        <NavigationMenuProvider>
          <Header />
          <GameNavigationBar drawerWidth={200} />
        </NavigationMenuProvider>
      </TranslationsProvider>
    </MemoryRouter>
  )
}

afterEach(() => vi.unstubAllGlobals())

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
