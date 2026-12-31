import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'

import GameNavigationBar from '../components/game-navigation-bar/GameNavigationBar'
import { changelog } from '../data/changelog'
import GameChangelogPage from '../pages/game/GameChangelogPage'
import { GAME_CHANGELOG_PATH } from '../routes/routes'
import NavigationMenuProvider from '../store/NavigationMenuProvider'
import { TranslationsProvider } from '../store/TranslationContext'

vi.mock('../store/MessagesContext', () => ({ useMessages: () => ({ unreadMessages: 0 }) }))

// The tests also need an old version.
beforeAll(() => {
  changelog.push({ version: 'v0.0.0', date: '2020-01-31', title: 'Old', changes: ['One', 'Two'] })
})

function renderGame() {
  render(
    <MemoryRouter>
      <TranslationsProvider>
        <NavigationMenuProvider>
          <GameNavigationBar drawerWidth={200} />
          <Routes>
            <Route path="/" element={null} />
            <Route path={GAME_CHANGELOG_PATH} element={<GameChangelogPage />} />
          </Routes>
        </NavigationMenuProvider>
      </TranslationsProvider>
    </MemoryRouter>
  )
}

const getSection = (name: string) => within(screen.getByText(name).closest('li')!)

it('shows the current version in the menu, next to the news', () => {
  renderGame()
  expect(getSection('Novedades').getByText(changelog[0].version)).toBeInTheDocument()
  expect(screen.getAllByText(changelog[0].version)).toHaveLength(1)
})

it('keeps the link to the code', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null)
  renderGame()
  fireEvent.click(getSection('Código').getByRole('button'))
  expect(open).toHaveBeenCalledWith('https://github.com/DaniSomoza/galactic-commander', '_blank')
  open.mockRestore()
})

it('opens the page with the changes of every version, the first one as the current', () => {
  renderGame()
  fireEvent.click(getSection('Novedades').getByRole('button'))

  const versions = screen.getAllByRole('article')
  expect(versions).toHaveLength(changelog.length)
  changelog.forEach(({ version, date, title, changes }, index) => {
    const entry = within(versions[index])
    expect(entry.getByRole('heading', { name: version })).toBeInTheDocument()
    expect(entry.getByText(date.split('-').reverse().join('/'))).toBeInTheDocument()
    expect(entry.getByText(title)).toBeInTheDocument()
    expect(entry.getAllByRole('listitem').map((item) => item.textContent)).toEqual(changes)
    expect(entry.queryAllByText('Versión actual')).toHaveLength(index === 0 ? 1 : 0)
  })
})

it('has unique versions with a valid date, the most recent first', () => {
  const versions = changelog.map(({ version }) => version)
  expect(new Set(versions).size).toBe(versions.length)
  const dates = changelog.map(({ date }) => date)
  expect(dates.map((date) => new Date(date).toISOString().slice(0, 10))).toEqual(dates)
  expect(dates).toEqual([...dates].sort().reverse())
})
