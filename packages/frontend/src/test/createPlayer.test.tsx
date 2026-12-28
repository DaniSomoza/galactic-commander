import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AxiosError, type AxiosResponse } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'

import Api from '../endpoints/Api'
import CreatePlayer from '../pages/game/CreatePlayer'
import { TranslationsProvider } from '../store/TranslationContext'

vi.mock('../store/AuthorizationContext', () => ({
  useAuthorization: () => ({ sessionToken: 'session' })
}))
vi.mock('../endpoints/Api', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const race = {
  description: 'HUMANS_RACE_DESCRIPTION',
  tags: ['Colonizer'],
  isAvailable: true,
  maxPlanetsAllowed: 5,
  baseTroopsPopulation: 15,
  baseFleetEnergy: 1_000,
  bonus: { FLEET_SHIELD_BONUS: 10 }
}
const races = [
  { ...race, name: 'ELDERS_RACE_NAME', isAvailable: false },
  { ...race, name: 'PIRATES_RACE_NAME', description: 'PIRATES_RACE_DESCRIPTION', bonus: {} },
  { ...race, name: 'HUMANS_RACE_NAME' }
]
const failure = (status: number, error: string, details = {}) =>
  new AxiosError(error, undefined, undefined, undefined, {
    status,
    data: { error, details }
  } as AxiosResponse)

beforeEach(() => {
  vi.mocked(Api.get).mockImplementation(async (url) => {
    if (url.endsWith('/player')) {
      throw failure(404, 'player not found')
    }
    if (url.includes('/task')) {
      return { data: { task: { taskId: 'created', status: 'PENDING' } } } as AxiosResponse
    }
    return { data: { races } } as AxiosResponse
  })
  vi.mocked(Api.post).mockResolvedValue({
    data: { task: { taskId: 'created' } }
  } as AxiosResponse)
})

function renderPage() {
  render(
    <TranslationsProvider>
      <MemoryRouter>
        <CreatePlayer />
      </MemoryRouter>
    </TranslationsProvider>
  )
}

it('describes the selected race and submits only that race after the confirmation', async () => {
  renderPage()
  // the first available race is selected
  expect(await screen.findByRole('button', { name: 'piratas' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  expect(screen.getByText(/Forajidos sin patria/)).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'humanos' }))
  expect(screen.getByRole('button', { name: 'humanos' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByText(/Forajidos sin patria/)).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'humanos' })).toBeInTheDocument()
  expect(screen.getByText(/Un imperio disciplinado/)).toBeInTheDocument()
  expect(screen.getByText('Colonizadora')).toBeInTheDocument()
  expect(screen.getByText('Las mejores defensas del juego')).toBeInTheDocument()
  expect(screen.getByText('Las naves más lentas')).toBeInTheDocument()
  expect(screen.getByText('Planetas máximos: 5')).toBeInTheDocument()
  expect(screen.getByText('Población de tropas: 15')).toBeInTheDocument()
  expect(screen.getByText('Energía de flota: 1000')).toBeInTheDocument()
  expect(screen.getByText('+10% Escudos de naves')).toBeInTheDocument()

  fireEvent.click(screen.getByText('Siguiente'))
  expect(screen.getByRole('alert')).toHaveTextContent('no podrás cambiar de raza')
  expect(screen.getByRole('heading', { name: 'humanos' })).toBeInTheDocument()
  expect(Api.post).not.toHaveBeenCalled()

  fireEvent.click(screen.getByText('Empezar a jugar'))
  await screen.findByText('Creando tu jugador...')
  expect(Api.post).toHaveBeenCalledWith(expect.stringMatching(/\/player$/), {
    raceName: 'HUMANS_RACE_NAME'
  })
})

it('shows the races that are not available, but they cannot be chosen', async () => {
  renderPage()
  const elders = await screen.findByRole('button', { name: /ancianos/ })
  expect(elders).toBeDisabled()
  expect(elders).toHaveTextContent('Próximamente')
  expect(screen.getByRole('button', { name: 'humanos' })).toBeEnabled()
})

type Task = 'PENDING' | 'PROCESSED' | 'ERROR'

// A fake server with the orders of the user. Each order is a task with its status.
describe('the order of a new player', () => {
  const player = { planets: { colonies: [], principal: {} }, race: { units: [] } }
  let tasks: Task[]
  let hasPlayer: boolean
  let hasConnection: boolean

  const order = async () => {
    if (!hasConnection) {
      throw new AxiosError('Network Error')
    }
    if (hasPlayer || tasks[tasks.length - 1] === 'PENDING') {
      throw failure(409, 'player already created')
    }
    tasks.push('PENDING')
    return { data: { task: { taskId: String(tasks.length) } } } as AxiosResponse
  }

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    tasks = []
    hasPlayer = false
    hasConnection = true
    vi.mocked(Api.get).mockImplementation(async (url) => {
      if (!hasConnection) {
        throw new AxiosError('Network Error')
      }
      if (url.endsWith('/player')) {
        if (hasPlayer) {
          return { data: { player } } as AxiosResponse
        }
        const isWithoutPlayer = !tasks.length || tasks[tasks.length - 1] === 'PROCESSED'
        throw failure(404, 'player not found', {
          taskId: isWithoutPlayer ? undefined : String(tasks.length)
        })
      }
      if (url.includes('/task')) {
        const taskId = url.split('taskId=')[1]
        return { data: { task: { taskId, status: tasks[Number(taskId) - 1] } } } as AxiosResponse
      }
      return { data: { races } } as AxiosResponse
    })
    vi.mocked(Api.post).mockReset().mockImplementation(order)
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  // opening the page again is a reload: nothing is kept in memory
  function open() {
    cleanup()
    render(
      <TranslationsProvider>
        <MemoryRouter initialEntries={['/create-player']}>
          <Routes>
            <Route path="/create-player" element={<CreatePlayer />} />
            <Route path="/" element={<p>dashboard</p>} />
          </Routes>
        </MemoryRouter>
      </TranslationsProvider>
    )
  }

  async function create() {
    await screen.findByRole('button', { name: 'piratas' })
    fireEvent.click(screen.getByText('Siguiente'))
    fireEvent.click(screen.getByText('Empezar a jugar'))
  }

  const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))

  // the page asks for the task every second
  async function finish(status: Task) {
    tasks[tasks.length - 1] = status
    hasPlayer = status === 'PROCESSED'
    await wait(2_000)
  }

  const loading = () => screen.findByText('Creando tu jugador...')
  const failed = async () =>
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido crear el jugador')

  it('enters the game when the player is created', async () => {
    open()
    await create()
    await loading()
    await wait(3_000)
    expect(screen.queryByText('dashboard')).not.toBeInTheDocument()
    await finish('PROCESSED')
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
    expect(Api.post).toHaveBeenCalledTimes(1)
  })

  it('follows a pending order after a reload until the player exists', async () => {
    tasks = ['PENDING']
    open()
    await loading()
    await finish('PROCESSED')
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
    expect(Api.post).not.toHaveBeenCalled()
  })

  it('shows that a pending order failed after a reload, and allows another one', async () => {
    tasks = ['PENDING']
    open()
    await loading()
    await finish('ERROR')
    await failed()

    await create()
    await loading()
    await wait(3_000)
    // the error of the first order is not the one of the second
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await finish('PROCESSED')
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
  })

  it('allows another order when the first one fails without a reload', async () => {
    open()
    await create()
    await loading()
    await finish('ERROR')
    await failed()
    await create()
    await loading()
    await finish('ERROR')
    await failed()
  })

  it('shows the last failed order after a reload', async () => {
    tasks = ['ERROR']
    open()
    await failed()
    expect(screen.getByRole('button', { name: 'piratas' })).toBeInTheDocument()
  })

  it('enters the game after a reload when the player was created', async () => {
    tasks = ['PROCESSED']
    hasPlayer = true
    open()
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
  })

  it('enters the game when another tab created the player', async () => {
    open()
    await screen.findByRole('button', { name: 'piratas' })
    hasPlayer = true
    await create()
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
  })

  it.each<Task>(['PROCESSED', 'ERROR'])(
    'follows the order of another tab until it ends (%s)',
    async (status) => {
      open()
      await screen.findByRole('button', { name: 'piratas' })
      tasks = ['PENDING']
      await create()
      await loading()
      await wait(3_000)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      await finish(status)
      if (status === 'PROCESSED') {
        expect(await screen.findByText('dashboard')).toBeInTheDocument()
      } else {
        await failed()
      }
    }
  )

  it('enters the game when two orders were accepted and the other one won', async () => {
    tasks = ['PENDING']
    open()
    await loading()
    tasks = ['ERROR']
    hasPlayer = true
    await wait(2_000)
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
  })

  it.each([
    [409, 'user is not activated'],
    [500, 'Internal Server error']
  ])('does not wait after another error (%i %s)', async (status, error) => {
    open()
    vi.mocked(Api.post).mockRejectedValueOnce(failure(status, error))
    await create()
    await failed()
    expect(screen.getByRole('button', { name: 'piratas' })).toBeInTheDocument()
  })

  it('follows an order whose answer was lost', async () => {
    open()
    vi.mocked(Api.post).mockImplementationOnce(async () => {
      await order()
      throw new AxiosError('Network Error')
    })
    await create()
    await loading()
    await wait(3_000)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await finish('PROCESSED')
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
  })

  it('keeps following the order after a network error', async () => {
    open()
    await create()
    await loading()
    hasConnection = false
    await wait(5_000)
    await loading()
    hasConnection = true
    await finish('PROCESSED')
    expect(await screen.findByText('dashboard')).toBeInTheDocument()
  })
})
