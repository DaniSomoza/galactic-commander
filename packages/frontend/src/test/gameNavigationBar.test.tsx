import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'

import GameNavigationBar from '../components/game-navigation-bar/GameNavigationBar'
import { TranslationsProvider } from '../store/TranslationContext'

vi.mock('../store/MessagesContext', () => ({ useMessages: () => ({ unreadMessages: 0 }) }))

it('shows only the sections with content', () => {
  render(
    <MemoryRouter>
      <TranslationsProvider>
        <GameNavigationBar drawerWidth={200} />
      </TranslationsProvider>
    </MemoryRouter>
  )

  expect(screen.getByText('Investigaciones')).toBeInTheDocument()
  expect(screen.getByText('Simular Batallas')).toBeInTheDocument()
  for (const section of ['Recursos', 'Especiales', 'Flotas']) {
    expect(screen.queryByText(section)).not.toBeInTheDocument()
  }
})
