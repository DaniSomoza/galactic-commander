import { act, fireEvent, render, screen, within } from '@testing-library/react'
import type { getRankingResponseType } from 'game-api-microservice/src/types/Ranking'
import { vi } from 'vitest'

import { LANGUAGE_SELECTED_STORAGE_KEY, RETRY_INTERVAL } from '../constants'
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
  const view = render(
    <TranslationsProvider>
      <GameRankingPage />
    </TranslationsProvider>
  )
  await act(async () => {})
  return view
}

function pendingAnswer() {
  let resolve: (value: object) => void = () => {}
  let reject: (error: Error) => void = () => {}
  const answer = new Promise((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return {
    answer,
    send: (value: object) => act(async () => resolve(value)),
    fail: () => act(async () => reject(new Error()))
  }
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
  const late = pendingAnswer()
  getRanking.mockReturnValueOnce(late.answer)
  fireEvent.click(screen.getByRole('button', { name: /page 2/ }))
  fireEvent.click(screen.getByRole('button', { name: /page 1/ }))
  await late.send(answer({ players: [player(23, 'late')] }))
  expect(screen.getByText('leader')).toBeInTheDocument()
  expect(screen.queryByText('late')).toBeNull()
})

it('shows an empty ranking of a new player', async () => {
  getRanking.mockResolvedValueOnce(answer({ position: null, ownPage: null, total: 0, pages: 0 }))
  await open()
  expect(screen.getByText('No hay jugadores en esta página')).toBeInTheDocument()
  expect(screen.queryByText(/Tu posición/)).toBeNull()
})

const goToPage = async (page: number) => {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`page ${page}`) }))
  await act(async () => {})
}
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))
const MINUTE = 60_000

describe('the updates', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('asks for the ranking every minute, and stops when the page is closed', async () => {
    const { unmount } = await open()
    expect(getRanking).toHaveBeenCalledTimes(1)
    await wait(MINUTE - 1)
    expect(getRanking).toHaveBeenCalledTimes(1)
    await wait(1)
    expect(getRanking).toHaveBeenCalledTimes(2)
    await wait(MINUTE * 3)
    expect(getRanking).toHaveBeenCalledTimes(5)

    unmount()
    expect(vi.getTimerCount()).toBe(0)
    await wait(MINUTE * 3)
    expect(getRanking).toHaveBeenCalledTimes(5)
  })

  it('shows a new player when the ranking has them, without hiding the table', async () => {
    getRanking.mockResolvedValueOnce(
      answer({ players: [player(1, 'leader')], position: null, ownPage: null, total: 1, pages: 1 })
    )
    await open()
    expect(screen.queryByText(/Tu posición/)).toBeNull()

    const update = pendingAnswer()
    getRanking.mockReturnValueOnce(update.answer)
    await wait(MINUTE)
    expect(screen.getByText('leader')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).toBeNull()

    const rich = { ...player(1, 'me', 'Orion'), points: { ...player(1, 'me').points, total: 777 } }
    await update.send(
      answer({ players: [rich, player(2, 'leader')], position: 1, ownPage: 1, total: 2, pages: 1 })
    )
    expect(screen.getByText('Tu posición: 1 de 2')).toBeInTheDocument()
    const [, first, second] = screen.getAllByRole('row')
    expect(first).toHaveAttribute('aria-current', 'true')
    expect(within(first).getByText('777')).toBeInTheDocument()
    expect(within(first).getByText('piratas · Orion')).toBeInTheDocument()
    expect(second).not.toHaveAttribute('aria-current')
  })

  it('keeps the page, and the button goes to the new page of the player', async () => {
    getRanking.mockImplementation(async (page: number) =>
      answer({ players: [player(page * 20, `page-${page}`)], ownPage: 2, total: 60, pages: 3 })
    )
    await open()
    await goToPage(2)
    expect(screen.queryByRole('button', { name: 'Ir a mi posición' })).toBeNull()

    getRanking.mockImplementation(async (page: number) =>
      answer({ players: [player(page * 20, `page-${page}`)], ownPage: 3, total: 60, pages: 3 })
    )
    await wait(MINUTE)
    expect(getRanking).toHaveBeenLastCalledWith(2)
    expect(screen.getByText('page-2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ir a mi posición' }))
    await wait(0)
    expect(getRanking).toHaveBeenLastCalledWith(3)
    expect(screen.getByText('page-3')).toBeInTheDocument()

    // only the current page is updated
    getRanking.mockClear()
    await wait(MINUTE)
    expect(getRanking.mock.calls).toEqual([[3]])
  })

  it('waits for a slow answer before asking again', async () => {
    const slow = pendingAnswer()
    getRanking.mockReturnValueOnce(slow.answer)
    await open()
    await wait(MINUTE * 3)
    expect(getRanking).toHaveBeenCalledTimes(1)
    await slow.send(answer({ players: [player(1, 'leader')] }))
    await wait(MINUTE)
    expect(getRanking).toHaveBeenCalledTimes(2)
  })
})

describe('the errors', () => {
  const retryButton = () => screen.getByRole('button', { name: 'Reintentar' })

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    localStorage.clear()
  })

  it('recovers alone after several errors in the first load', async () => {
    getRanking.mockRejectedValueOnce(new Error()).mockRejectedValueOnce(new Error())
    await open()
    expect(screen.getByRole('alert')).toHaveTextContent('No se puede conectar con el servidor')
    expect(screen.queryByRole('table')).toBeNull()
    await wait(RETRY_INTERVAL)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await wait(RETRY_INTERVAL)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('leader')).toBeInTheDocument()

    // it goes back to one request each minute
    getRanking.mockClear()
    await wait(MINUTE)
    expect(getRanking).toHaveBeenCalledTimes(1)
  })

  it('tries again with the button, only once at a time', async () => {
    getRanking.mockRejectedValueOnce(new Error())
    await open()
    const slow = pendingAnswer()
    getRanking.mockReturnValueOnce(slow.answer)
    fireEvent.click(retryButton())
    fireEvent.click(retryButton())
    fireEvent.click(retryButton())
    await wait(RETRY_INTERVAL * 2)
    expect(getRanking).toHaveBeenCalledTimes(2)
    await slow.send(answer({ players: [player(1, 'leader')] }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('leader')).toBeInTheDocument()
  })

  it('keeps the last ranking of the page when an update fails', async () => {
    await open()
    await goToPage(2)
    getRanking.mockRejectedValueOnce(new Error())
    await wait(MINUTE)
    expect(screen.getByText('me')).toBeInTheDocument()
    expect(retryButton()).toBeInTheDocument()
    expect(screen.getByText(/pueden estar desactualizados/)).toBeInTheDocument()

    await wait(RETRY_INTERVAL)
    expect(getRanking).toHaveBeenLastCalledWith(2)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByText(/pueden estar desactualizados/)).toBeNull()
  })

  it('does not show the players of another page after an error', async () => {
    await open()
    getRanking.mockRejectedValueOnce(new Error())
    await goToPage(2)
    expect(screen.queryByText('leader')).toBeNull()
    expect(retryButton()).toBeInTheDocument()
    expect(screen.queryByText(/pueden estar desactualizados/)).toBeNull()

    fireEvent.click(retryButton())
    await wait(0)
    expect(getRanking).toHaveBeenLastCalledWith(2)
    expect(screen.getByText('me')).toBeInTheDocument()
  })

  it('ignores an old error', async () => {
    await open()
    const old = pendingAnswer()
    getRanking.mockReturnValueOnce(old.answer)
    await goToPage(2)
    await goToPage(1)
    await old.fail()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByText('leader')).toBeInTheDocument()
  })

  it('stops trying when the page is closed', async () => {
    getRanking.mockRejectedValue(new Error())
    const { unmount } = await open()
    unmount()
    await wait(RETRY_INTERVAL * 3)
    expect(getRanking).toHaveBeenCalledTimes(1)
  })

  it('has the texts in English too', async () => {
    localStorage.setItem(LANGUAGE_SELECTED_STORAGE_KEY, 'english')
    await open()
    getRanking.mockRejectedValueOnce(new Error())
    await wait(MINUTE)
    expect(screen.getByRole('alert')).toHaveTextContent('Cannot connect to the server')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.getByText(/may be out of date/)).toBeInTheDocument()
  })
})
