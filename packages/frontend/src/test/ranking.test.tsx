import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { getRankingResponseType } from 'game-api-microservice/src/types/Ranking'
import { vi } from 'vitest'

import GameRankingPage from '../pages/game/GameRankingPage'
import { TranslationsProvider } from '../store/TranslationContext'

const getRanking = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/rankingEndpoints', () => ({ getRanking }))

const player = (position: number, username: string, allianceName?: string) => ({
  position,
  username,
  allianceName,
  raceName: 'PIRATES_RACE_NAME',
  points: { total: 12_345, researches: 10_000, units: 2_000, battles: 345 }
})
const answer = (changes: Partial<getRankingResponseType>) => ({
  data: { players: [], position: 23, ownPage: 2, total: 25, pages: 2, ...changes }
})

async function open() {
  render(
    <TranslationsProvider>
      <GameRankingPage />
    </TranslationsProvider>
  )
  await act(async () => {})
}

beforeEach(() => {
  getRanking
    .mockReset()
    .mockImplementation(async (page: number) =>
      page === 1
        ? answer({ players: [player(1, 'leader', 'Orion'), player(2, 'other')] })
        : answer({ players: [player(23, 'me')] })
    )
})

it('shows the players with their race, alliance and points', async () => {
  await open()
  const [, leader, other] = screen.getAllByRole('row')
  expect(within(leader).getByText('piratas · Orion')).toBeInTheDocument()
  expect(
    within(leader)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
  ).toEqual(['1', 'leaderpiratas · Orion', '10.000', '2000', '345', '12.345'])
  expect(within(other).getByText('piratas')).toBeInTheDocument()
  expect(leader).not.toHaveAttribute('aria-current')
})

it('goes to the position of the player and highlights it', async () => {
  await open()
  expect(screen.getByText('Tu posición: 23 de 25')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Ir a mi posición' }))
  await act(async () => {})
  expect(getRanking).toHaveBeenLastCalledWith(2)
  expect(screen.getByText('me').closest('tr')).toHaveAttribute('aria-current', 'true')
  expect(screen.queryByRole('button', { name: 'Ir a mi posición' })).toBeNull()
})

it('changes the page and ignores an older answer', async () => {
  await open()
  let answerLate: (answer: object) => void = () => {}
  getRanking.mockImplementationOnce(() => new Promise((resolve) => (answerLate = resolve)))
  fireEvent.click(screen.getByRole('button', { name: /page 2/ }))
  fireEvent.click(screen.getByRole('button', { name: /page 1/ }))
  await act(async () => answerLate(answer({ players: [player(23, 'late')] })))
  expect(screen.getByText('leader')).toBeInTheDocument()
  expect(screen.queryByText('late')).toBeNull()
})

it('shows an empty ranking of a new player, and an error', async () => {
  getRanking.mockResolvedValueOnce(answer({ position: null, ownPage: null, total: 0, pages: 0 }))
  await open()
  expect(screen.getByText('No hay jugadores en esta página')).toBeInTheDocument()
  expect(screen.queryByText(/Tu posición/)).toBeNull()

  getRanking.mockRejectedValueOnce(new Error('no server'))
  await open()
  expect(screen.getByRole('alert')).toHaveTextContent('No se ha podido cargar el ranking')
})
