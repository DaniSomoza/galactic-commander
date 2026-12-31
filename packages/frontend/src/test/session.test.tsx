import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { vi } from 'vitest'

import {
  LANGUAGE_SELECTED_STORAGE_KEY,
  RETRY_INTERVAL,
  SESSION_TOKEN_STORAGE_KEY
} from '../constants'

// The whole application against a fake server, to check what a player sees after a reload.
type Answer = { status: number; data?: unknown }
type Server = (request: {
  path: string
  method: string
  token?: string
  body?: string
}) => Answer | Promise<Answer> | undefined

const notFound = { status: 404, data: { error: 'player not found', details: {} } }
const unauthorized = { status: 401, data: { error: 'invalid session token', details: {} } }
const user = { status: 200, data: { user: { username: 'Nebula' } } }

let requests: { path: string; token?: string; body?: string }[] = []

async function open(path: string, server: Server, token = '') {
  localStorage.setItem(SESSION_TOKEN_STORAGE_KEY, token)
  window.history.replaceState({}, '', path)
  // a page reload evaluates every module again
  vi.resetModules()
  const { default: Api } = await import('../endpoints/Api')
  const { default: App } = await import('../App')

  Api.axiosInstance.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const request = {
      path: config.url!.replace(/^(https?:\/\/[^/]+|undefined)/, ''),
      method: config.method!,
      body: config.data,
      token: config.headers.get('Authorization')?.toString().replace('Bearer ', '')
    }
    requests.push(request)
    const answer = (await server(request)) ?? {
      status: 200,
      data: { races: [], messages: [], fleets: [], tasks: [] }
    }
    if (!answer.status) {
      throw new AxiosError('Network Error', 'ERR_NETWORK', config)
    }
    const response = { ...answer, config, headers: {}, statusText: '' } as AxiosResponse
    if (answer.status >= 400) {
      throw new AxiosError('failed', undefined, config, undefined, response)
    }
    return response
  }
  render(<App />)
}

// The first import of the application takes some seconds, which are not part of any test.
beforeAll(async () => {
  await import('../App')
}, 30_000)

beforeEach(() => {
  requests = []
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  localStorage.clear()
  vi.restoreAllMocks()
})

it('sends the token in the first requests of a reloaded page', async () => {
  await open('/tasks', ({ path }) => (path === '/user' ? user : { status: 0 }), 'valid')
  await waitFor(() => expect(requests.some(({ path }) => path === '/player')).toBe(true))
  expect(requests.map(({ token }) => token)).toEqual(requests.map(() => 'valid'))
})

it.each([
  ['a server error', 500, { error: 'Internal Server error' }],
  ['no connection', 0, undefined],
  ['a 404 that is not of the player', 404, '<html>Not found</html>']
])('stays in the page after %s and recovers', async (_name, status, data) => {
  let answer: Answer = { status, data }
  await open('/tasks', ({ path }) => (path === '/player' ? answer : undefined), 'valid')
  const retry = await screen.findByRole('button', { name: 'Reintentar' })
  expect(window.location.pathname).toBe('/tasks')
  expect(localStorage.getItem(SESSION_TOKEN_STORAGE_KEY)).toBe('valid')

  answer = notFound
  fireEvent.click(retry)
  await waitFor(() => expect(window.location.pathname).toBe('/create-player'))
})

it('goes to create player only when the server says that there is no player', async () => {
  await open('/', ({ path }) => (path === '/player' ? notFound : undefined), 'valid')
  await waitFor(() => expect(window.location.pathname).toBe('/create-player'))
})

it('goes to login with an expired session, without loops, and explains it', async () => {
  await open('/tasks', () => unauthorized, 'expired')
  expect(await screen.findByText(/Tu sesión ha terminado/)).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
  await waitFor(() => expect(localStorage.getItem(SESSION_TOKEN_STORAGE_KEY)).toBe(''))
  const sent = requests.length
  await new Promise((resolve) => setTimeout(resolve, 100))
  expect(requests).toHaveLength(sent)
})

const banned = { status: 403, data: { error: 'user banned', details: {} } }
const deleted = { status: 404, data: { error: 'user not found', details: {} } }
const inactive = { status: 403, data: { error: 'user not activated', details: {} } }
const player = {
  status: 200,
  data: {
    pendingQueueWork: false,
    player: {
      user: { username: 'Nebula' },
      race: { units: [], researches: [] },
      planets: { principal: undefined, colonies: [] },
      perks: [],
      researches: { researched: [], queue: [] },
      fleets: [],
      units: []
    }
  }
}
const storedToken = () => localStorage.getItem(SESSION_TOKEN_STORAGE_KEY)
const sentTo = (path: string) => requests.filter((request) => request.path === path)
// timers also advance alone, for the waits of the testing library
const useFakeTimers = () => vi.useFakeTimers({ shouldAdvanceTime: true })
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))

const AVATAR = { name: 'show 4 new mails' }

async function expectUser(username: string) {
  fireEvent.mouseOver(await screen.findByRole('button', AVATAR))
  expect(await screen.findByRole('tooltip')).toHaveTextContent(`Logged as ${username}`)
}

function pendingAnswer() {
  let send: (answer: Answer) => void = () => undefined
  const answer = new Promise<Answer>((resolve) => {
    send = resolve
  })
  return { answer, send: (value: Answer) => act(async () => send(value)) }
}

describe('the user of the session', () => {
  it.each([
    ['banned', banned],
    ['deleted', deleted],
    ['not active', inactive]
  ])('closes the session of a %s user, and stops asking', async (_name, answer) => {
    useFakeTimers()
    await open('/', ({ path }) => (path === '/user' ? answer : { status: 0 }), 'valid')
    expect(await screen.findByText(/Tu sesión ha terminado/)).toBeInTheDocument()
    expect(storedToken()).toBe('')
    await wait(RETRY_INTERVAL * 3)
    expect(sentTo('/user')).toHaveLength(1)
  })

  it.each<[string, Answer]>([
    ['no connection', { status: 0 }],
    ['a server error', { status: 500, data: { error: 'Internal Server error' } }],
    ['a 503 of the proxy', { status: 503, data: '<html>Unavailable</html>' }],
    ['a 404 of the proxy', { status: 404, data: '<html>Not found</html>' }],
    ['a generic 404', { status: 404, data: { error: 'Not Found', message: 'Route not found' } }],
    ['a generic 403', { status: 403, data: { error: 'Forbidden' } }]
  ])('keeps the session after %s and recovers, with the player working', async (_name, error) => {
    useFakeTimers()
    let answer = error
    await open(
      '/settings',
      ({ path }) => (path === '/user' ? answer : path === '/player' ? player : undefined),
      'valid'
    )
    await waitFor(() => expect(sentTo('/user')).toHaveLength(1))
    await wait(RETRY_INTERVAL)
    expect(sentTo('/user')).toHaveLength(2)
    expect(storedToken()).toBe('valid')
    expect(window.location.pathname).toBe('/settings')
    expect(screen.queryByRole('button', AVATAR)).not.toBeInTheDocument()

    answer = user
    await wait(RETRY_INTERVAL)
    await expectUser('Nebula')
    await wait(RETRY_INTERVAL * 3)
    expect(sentTo('/user')).toHaveLength(3)
  })

  it('stops trying when the server says that the user is banned', async () => {
    useFakeTimers()
    let answer: Answer = { status: 0 }
    await open('/', ({ path }) => (path === '/user' ? answer : { status: 0 }), 'valid')
    await waitFor(() => expect(sentTo('/user')).toHaveLength(1))
    answer = banned
    await wait(RETRY_INTERVAL)
    expect(await screen.findByText(/Tu sesión ha terminado/)).toBeInTheDocument()
    await wait(RETRY_INTERVAL * 3)
    expect(sentTo('/user')).toHaveLength(2)
  })

  it.each(['/user', '/player'])('sends one request at a time to a slow %s', async (slow) => {
    useFakeTimers()
    const answers: ReturnType<typeof pendingAnswer>[] = []
    const server: Server = ({ path }) => {
      if (path === slow) {
        answers.push(pendingAnswer())
        return answers[answers.length - 1].answer
      }
      return path === '/player' ? notFound : undefined
    }
    await open('/create-player', server, 'valid')
    await wait(RETRY_INTERVAL * 3)
    expect(answers).toHaveLength(1)
    await answers[0].send({ status: 500 })
    await wait(RETRY_INTERVAL * 3)
    expect(answers).toHaveLength(2)
  })
})

describe('a change of session', () => {
  const login = {
    status: 200,
    data: { sessionToken: 'second', user: { username: 'Centauri' } }
  }

  async function logout() {
    fireEvent.click(await screen.findByText('Logout'))
    await waitFor(() => expect(window.location.pathname).toBe('/login'))
  }

  async function changeUser() {
    await logout()
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await screen.findByRole('button', AVATAR)
  }

  it.each<[string, string, Answer]>([
    ['the user', '/user', user],
    ['a banned user', '/user', banned],
    ['a deleted user', '/user', deleted],
    ['an expired session', '/user', unauthorized],
    ['a temporary error', '/user', { status: 500 }],
    ['the player', '/player', player],
    ['a user without player', '/player', notFound]
  ])('ignores an old answer with %s', async (_name, oldPath, oldAnswer) => {
    useFakeTimers()
    const { answer, send } = pendingAnswer()
    const secondPlayer = pendingAnswer()
    await open(
      '/settings',
      ({ path, token }) => {
        if (path === '/user/session') {
          return login
        }
        if (token === 'first' && path === oldPath) {
          return answer
        }
        return path === '/player' ? secondPlayer.answer : undefined
      },
      'first'
    )
    await waitFor(() => expect(sentTo(oldPath)).not.toHaveLength(0))
    await changeUser()
    await send(oldAnswer)
    await wait(RETRY_INTERVAL * 2)
    expect(storedToken()).toBe('second')
    expect(window.location.pathname).toBe('/')
    await expectUser('Centauri')

    // the player of the new session decides where to go
    await secondPlayer.send(notFound)
    await waitFor(() => expect(window.location.pathname).toBe('/create-player'))
  })

  it('does not restore the user after a logout', async () => {
    const { answer, send } = pendingAnswer()
    await open('/settings', ({ path }) => (path === '/user' ? answer : undefined), 'first')
    await logout()
    await send(user)
    // the header shows the user of the context as soon as there is a session
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(sentTo('/user/session')).toHaveLength(1))
    expect(screen.queryByRole('button', AVATAR)).not.toBeInTheDocument()
    expect(storedToken()).toBe('')
  })

  it('stops the attempts of the previous session', async () => {
    useFakeTimers()
    await open(
      '/settings',
      ({ path }) => (path === '/user/session' ? login : path === '/user' ? { status: 0 } : player),
      'first'
    )
    await waitFor(() => expect(sentTo('/user')).toHaveLength(1))
    await changeUser()
    await wait(RETRY_INTERVAL * 3)
    expect(sentTo('/user')).toHaveLength(1)
  })
})

it('goes from create player to login without a session', async () => {
  await open('/create-player', () => undefined)
  await waitFor(() => expect(window.location.pathname).toBe('/login'))
})

it('explains why the login fails and enters after a correct one', async () => {
  let answer: Answer = { status: 401, data: { error: 'invalid credentials', details: {} } }
  await open('/login', ({ path }) => {
    if (path === '/user/session') {
      return answer
    }
    return path === '/player' ? notFound : undefined
  })
  fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'a@example.org' } })
  const send = () => fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  send()
  expect(await screen.findByText('El email o la contraseña no son correctos.')).toBeInTheDocument()
  answer = { status: 403, data: { error: 'user not activated', details: {} } }
  send()
  expect(await screen.findByText(/aún no está activada/)).toBeInTheDocument()
  answer = { status: 429, data: { error: 'too many requests' } }
  send()
  expect(await screen.findByText(/Demasiados intentos/)).toBeInTheDocument()
  answer = { status: 0 }
  send()
  expect(await screen.findByText(/No se puede conectar/)).toBeInTheDocument()

  answer = { status: 200, data: { sessionToken: 'new', user: { username: 'Nebula' } } }
  send()
  await waitFor(() => expect(window.location.pathname).toBe('/create-player'))
  expect(requests.find(({ path }) => path === '/player')?.token).toBe('new')
})

it('says which field of the registration is wrong', async () => {
  let answer: Answer = {
    status: 400,
    data: { error: '"username" length', details: [{ path: ['username'] }] }
  }
  await open('/register', ({ path }) => (path === '/user' ? answer : undefined))
  const send = () => fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
  send()
  expect(await screen.findByRole('alert')).toHaveTextContent('El nombre de usuario debe tener')
  answer = { status: 409, data: { error: 'E11000', details: { keyPattern: { email: 1 } } } }
  send()
  expect(await screen.findByText('Ya existe una cuenta con este email.')).toBeInTheDocument()
  answer = { status: 201, data: {} }
  send()
  expect(await screen.findByText('¡Revisa tu correo!')).toBeInTheDocument()
})

it('registers with the selected language, which also changes the page', async () => {
  const server: Server = ({ path }) => (path === '/user' ? { status: 201, data: {} } : undefined)
  await open('/register', server)
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Idioma' }))
  fireEvent.click(screen.getByRole('option', { name: 'English' }))
  fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'nebula@example.com' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(await screen.findByText(/link to nebula@example.com/)).toBeInTheDocument()
  expect(JSON.parse(requests[0].body!)).toMatchObject({ language: 'english' })
  expect(localStorage.getItem(LANGUAGE_SELECTED_STORAGE_KEY)).toBe('english')
})

it.each([
  ['the language of the account in a new browser', null, 'english'],
  ['the language that the player chose in this browser', 'spanish', 'spanish']
])('uses %s after the login', async (_name, stored, expected) => {
  if (stored) {
    localStorage.setItem(LANGUAGE_SELECTED_STORAGE_KEY, stored)
  }
  const data = { sessionToken: 'new', user: { username: 'Nebula', language: 'english' } }
  await open('/login', ({ path }) => {
    if (path === '/user/session') {
      return { status: 200, data }
    }
    return path === '/player' ? notFound : undefined
  })
  expect(localStorage.getItem(LANGUAGE_SELECTED_STORAGE_KEY)).toBe(stored)
  fireEvent.click(await screen.findByRole('button', { name: 'Entrar' }))
  await waitFor(() => expect(window.location.pathname).toBe('/create-player'))
  await waitFor(() => expect(localStorage.getItem(LANGUAGE_SELECTED_STORAGE_KEY)).toBe(expected))
})

it('tells the result of the activation', async () => {
  let answer: Answer = { status: 0 }
  const server: Server = ({ path }) => (path === '/user/activate' ? answer : undefined)
  await open('/user/activate?activationCode=code', server)
  const retry = await screen.findByRole('button', { name: 'Reintentar' })
  answer = { status: 200, data: { user: { username: 'Nebula', language: 'spanish' } } }
  fireEvent.click(retry)
  expect(await screen.findByText(/¡Cuenta activada!/)).toBeInTheDocument()

  cleanup()
  answer = { status: 409, data: { error: 'user already activated', details: {} } }
  await open('/user/activate?activationCode=code', server)
  expect(await screen.findByText(/ya estaba activada/)).toBeInTheDocument()

  cleanup()
  await open('/user/activate', server)
  expect(await screen.findByText(/no es válido/)).toBeInTheDocument()
})

describe('the button of the menu in a small screen', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  const OPEN = { name: 'Abrir el menú' }
  const CLOSE = { name: 'Cerrar el menú' }

  function expectNoButton() {
    expect(screen.queryByRole('button', OPEN)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', CLOSE)).not.toBeInTheDocument()
  }

  it.each(['/login', '/register', '/user/activate'])('is not in %s', async (path) => {
    await open(path, () => undefined)
    expect(window.location.pathname).toBe(path)
    expectNoButton()
  })

  it('is not in the creation of the player', async () => {
    const race = { name: 'PIRATES_RACE_NAME', isAvailable: true, tags: [], perks: [] }
    const server: Server = ({ path }) =>
      path === '/player' ? notFound : { status: 200, data: { races: [race] } }
    await open('/create-player', server, 'valid')
    await waitFor(() => expect(sentTo('/player')).not.toHaveLength(0))
    expect(window.location.pathname).toBe('/create-player')
    expectNoButton()
  })

  it('goes away, with the menu closed, if the game discovers that there is no player', async () => {
    const { answer, send } = pendingAnswer()
    await open('/', ({ path }) => (path === '/player' ? answer : undefined), 'valid')
    fireEvent.click(await screen.findByRole('button', OPEN))
    await send(notFound)
    await waitFor(() => expect(window.location.pathname).toBe('/create-player'))
    expectNoButton()
  })

  it('opens the menu of a player, which is closed after a new login', async () => {
    const login = { status: 200, data: { sessionToken: 'second', user: { username: 'Nebula' } } }
    const server: Server = ({ path }) =>
      path === '/user/session' ? login : path === '/player' ? player : undefined
    await open('/settings', server, 'first')
    fireEvent.click(await screen.findByRole('button', OPEN))
    expect(screen.getByRole('button', CLOSE)).toBeInTheDocument()
    expect(screen.getByText('Novedades')).toBeVisible()

    fireEvent.click(screen.getByText('Logout'))
    await waitFor(() => expect(window.location.pathname).toBe('/login'))
    expectNoButton()

    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('button', OPEN)).toBeInTheDocument()
    expect(screen.queryByRole('button', CLOSE)).not.toBeInTheDocument()
    expect(screen.getByText('Novedades')).not.toBeVisible()
  })
})
