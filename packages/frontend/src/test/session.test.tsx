import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { vi } from 'vitest'

import { SESSION_TOKEN_STORAGE_KEY } from '../constants'

// The whole application against a fake server, to check what a player sees after a reload.
type Answer = { status: number; data?: unknown }
type Server = (request: { path: string; method: string; token?: string }) => Answer | undefined

const notFound = { status: 404, data: { error: 'player not found', details: {} } }
const unauthorized = { status: 401, data: { error: 'invalid session token', details: {} } }
const user = { status: 200, data: { user: { username: 'Nebula' } } }

let requests: { path: string; token?: string }[] = []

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
      token: config.headers.get('Authorization')?.toString().replace('Bearer ', '')
    }
    requests.push(request)
    const answer = server(request) ?? {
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

beforeEach(() => {
  requests = []
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  cleanup()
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

it.each([403, 404])('closes the session of a banned or deleted user (%i)', async (status) => {
  await open(
    '/',
    ({ path }) => (path === '/user' ? { status, data: { error: 'user banned' } } : { status: 0 }),
    'valid'
  )
  expect(await screen.findByText(/Tu sesión ha terminado/)).toBeInTheDocument()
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

it('tells the result of the activation', async () => {
  let answer: Answer = { status: 0 }
  const server: Server = ({ path }) => (path === '/user/activate' ? answer : undefined)
  await open('/user/activate?activationCode=code', server)
  const retry = await screen.findByRole('button', { name: 'Reintentar' })
  answer = { status: 200, data: {} }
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
