import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { MessageType } from 'game-api-microservice/src/types/Message'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { vi } from 'vitest'

import { LANGUAGE_SELECTED_STORAGE_KEY, MESSAGES_POLLING_INTERVAL } from '../constants'
import GameMessagesPage from '../pages/game/GameMessagesPage'
import { MessagesProvider, useMessages } from '../store/MessagesContext'
import { TranslationsProvider } from '../store/TranslationContext'

const endpoints = vi.hoisted(() => ({
  getUnreadMessages: vi.fn(),
  getMessages: vi.fn(),
  markMessagesAsRead: vi.fn(),
  deleteMessages: vi.fn(),
  getBattleReport: vi.fn()
}))
vi.mock('../endpoints/game/messagesEndpoints', () => endpoints)

let username: string | undefined
vi.mock('../store/PlayerContext', () => ({
  // a new object in each render, like after an update of the player
  usePlayer: () => ({ player: username && { user: { username } } })
}))

// The inbox of the server. The newest message is the first one.
type Stored = { id: string; isRead: boolean }
let stored: Stored[]
const newMessages = (amount: number, prefix = 'm') =>
  Array.from({ length: amount }, (_, index) => ({ id: `${prefix}${index + 1}`, isRead: true }))
const unread = () => ({ unreadMessages: stored.filter(({ isRead }) => !isRead).length })
const toMessage = ({ id, isRead }: Stored): MessageType => ({
  messageId: id,
  isRead,
  type: 'BATTLE_REPORT_MESSAGE',
  createdAt: 1_000,
  data: { reportId: id, planet: id, resourcesLost: 0 }
})
const getPage = (page: number) => ({
  data: {
    messages: stored.slice((page - 1) * 20, page * 20).map(toMessage),
    ...unread(),
    total: stored.length,
    pages: Math.ceil(stored.length / 20),
    page
  }
})

function App() {
  const navigate = useNavigate()
  const { unreadMessages } = useMessages()
  return (
    <>
      <output>{unreadMessages}</output>
      <button onClick={() => navigate('/messages')}>open inbox</button>
      <button onClick={() => navigate('/tasks')}>leave inbox</button>
      <Routes>
        <Route path="/messages" element={<GameMessagesPage />} />
        <Route path="*" element={null} />
      </Routes>
    </>
  )
}

const tree = (path: string) => (
  <TranslationsProvider>
    <MemoryRouter initialEntries={[path]}>
      <MessagesProvider>
        <App />
      </MessagesProvider>
    </MemoryRouter>
  </TranslationsProvider>
)

const settle = () => act(async () => {})
const wait = (time: number) => act(() => vi.advanceTimersByTimeAsync(time))
const click = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }))
  await settle()
}
const goToPage = (page: number) => click(new RegExp(`page ${page}$`, 'i'))

async function open(path: string) {
  const view = render(tree(path))
  await settle()
  return { ...view, update: () => act(async () => view.rerender(tree(path))) }
}

async function setHidden(hidden: boolean) {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
  fireEvent(document, new Event('visibilitychange'))
  await settle()
}

function deferred() {
  let resolve: (value: object) => void = () => {}
  const answer = new Promise((onResolve) => {
    resolve = onResolve
  })
  return { answer, send: (value: object) => act(async () => resolve(value)) }
}

const counter = () => screen.getByRole('status').textContent
const isListed = (id: string) => !!screen.queryByRole('button', { name: new RegExp(`· ${id}\\b`) })
const requestedPages = () => endpoints.getMessages.mock.calls.map(([page]) => page)

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.setItem(LANGUAGE_SELECTED_STORAGE_KEY, 'spanish')
  username = 'Nebula'
  stored = newMessages(45)
  endpoints.getUnreadMessages.mockReset().mockImplementation(async () => ({ data: unread() }))
  endpoints.getMessages.mockReset().mockImplementation(async (page: number) => getPage(page))
  endpoints.markMessagesAsRead
    .mockReset()
    .mockImplementation(async ({ messageIds }: { messageIds?: string[] }) => {
      stored = stored.map((message) =>
        !messageIds || messageIds.includes(message.id) ? { ...message, isRead: true } : message
      )
      return { data: unread() }
    })
  endpoints.deleteMessages.mockReset().mockImplementation(async (ids: string[]) => {
    stored = stored.filter(({ id }) => !ids.includes(id))
    return { data: unread() }
  })
  endpoints.getBattleReport.mockReset().mockReturnValue(new Promise(() => {}))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('outside the inbox', () => {
  it('only requests the counter, every 30 seconds', async () => {
    stored[0].isRead = false
    await open('/tasks')
    expect(counter()).toBe('1')
    stored[1].isRead = false
    await wait(MESSAGES_POLLING_INTERVAL - 1)
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(1)
    await wait(1)
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(2)
    expect(counter()).toBe('2')
    expect(endpoints.getMessages).not.toHaveBeenCalled()
  })

  it('does not request it again when the player is updated', async () => {
    const { update } = await open('/tasks')
    await update()
    await update()
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(1)
  })

  it('waits for a slow answer before the next request', async () => {
    const slow = deferred()
    endpoints.getUnreadMessages.mockReturnValueOnce(slow.answer)
    await open('/tasks')
    await wait(MESSAGES_POLLING_INTERVAL * 3)
    await setHidden(true)
    await setHidden(false)
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(1)
    await slow.send({ data: { unreadMessages: 3 } })
    expect(counter()).toBe('3')
    await wait(MESSAGES_POLLING_INTERVAL)
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(2)
  })

  it('keeps the last counter after an error, and recovers', async () => {
    stored[0].isRead = false
    await open('/tasks')
    endpoints.getUnreadMessages.mockRejectedValueOnce(new Error())
    await wait(MESSAGES_POLLING_INTERVAL)
    expect(counter()).toBe('1')
    stored[1].isRead = false
    await wait(MESSAGES_POLLING_INTERVAL)
    expect(counter()).toBe('2')
  })

  it('has no requests without a player, and never shows the counter of the previous one', async () => {
    stored[0].isRead = false
    const { update } = await open('/tasks')
    const late = deferred()
    endpoints.getUnreadMessages.mockReturnValueOnce(late.answer)
    await wait(MESSAGES_POLLING_INTERVAL)

    username = undefined
    await update()
    expect(counter()).toBe('0')
    await late.send({ data: { unreadMessages: 9 } })
    await wait(MESSAGES_POLLING_INTERVAL * 2)
    expect(counter()).toBe('0')
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(2)

    stored = []
    username = 'Quasar'
    await update()
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(3)
    expect(counter()).toBe('0')
  })
})

describe.each([
  ['/tasks', endpoints.getUnreadMessages],
  ['/messages', endpoints.getMessages]
])('in a hidden tab: %s', (path, request) => {
  it('stops, and updates at once when the player comes back', async () => {
    await open(path)
    await setHidden(true)
    await wait(MESSAGES_POLLING_INTERVAL * 3)
    expect(request).toHaveBeenCalledTimes(1)
    await setHidden(false)
    expect(request).toHaveBeenCalledTimes(2)

    // several changes do not leave more than one timer
    await setHidden(true)
    await setHidden(false)
    expect(request).toHaveBeenCalledTimes(3)
    await wait(MESSAGES_POLLING_INTERVAL)
    expect(request).toHaveBeenCalledTimes(4)
  })

  it('leaves no timers nor listeners when it is closed', async () => {
    const { unmount } = await open(path)
    unmount()
    await setHidden(false)
    await wait(MESSAGES_POLLING_INTERVAL * 2)
    expect(request).toHaveBeenCalledTimes(1)
  })
})

describe('inbox', () => {
  it('shows the first page, the total and the counter of the whole inbox', async () => {
    stored[44].isRead = false
    await open('/messages')
    expect(requestedPages()).toEqual([1])
    expect(isListed('m20')).toBe(true)
    expect(isListed('m21')).toBe(false)
    expect(screen.getByText('45 mensajes · Página 1 de 3')).toBeInTheDocument()
    expect(counter()).toBe('1')
  })

  it('has its texts in English', async () => {
    localStorage.setItem(LANGUAGE_SELECTED_STORAGE_KEY, 'english')
    await open('/messages')
    expect(screen.getByText('45 messages · Page 1 of 3')).toBeInTheDocument()
  })

  it('replaces the counter requests while it is open', async () => {
    await open('/tasks')
    await click('open inbox')
    await wait(MESSAGES_POLLING_INTERVAL * 2)
    expect(requestedPages()).toEqual([1, 1, 1])
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(1)
    await click('leave inbox')
    await wait(MESSAGES_POLLING_INTERVAL)
    expect(requestedPages()).toEqual([1, 1, 1])
    expect(endpoints.getUnreadMessages).toHaveBeenCalledTimes(3)
  })

  it('stays in the selected page when a new message arrives', async () => {
    await open('/messages')
    await goToPage(2)
    expect(isListed('m21')).toBe(true)
    fireEvent.click(screen.getByText(/· m40$/))
    stored.unshift({ id: 'new', isRead: false })
    await wait(MESSAGES_POLLING_INTERVAL)
    expect(requestedPages()).toEqual([1, 2, 2])
    expect(isListed('m20')).toBe(true)
    expect(counter()).toBe('1')
    // the open message is now in the next page, but the player is still reading it
    expect(isListed('m40')).toBe(false)
    expect(screen.getByRole('button', { name: 'Borrar mensaje' })).toBeInTheDocument()
  })

  it('never shows the messages of another page', async () => {
    await open('/messages')
    const late = deferred()
    endpoints.getMessages.mockReturnValueOnce(late.answer)
    await goToPage(2)
    expect(isListed('m1')).toBe(false)
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    await goToPage(3)
    await late.send(getPage(2))
    expect(isListed('m21')).toBe(false)
    expect(isListed('m41')).toBe(true)
  })

  it('offers a retry when the first page fails', async () => {
    endpoints.getMessages.mockRejectedValueOnce(new Error())
    await open('/messages')
    expect(screen.getByText(/No se puede conectar/)).toBeInTheDocument()
    await click('Reintentar')
    expect(isListed('m1')).toBe(true)
  })

  it('keeps the page after a failed update, and recovers in the next one', async () => {
    await open('/messages')
    endpoints.getMessages.mockRejectedValueOnce(new Error())
    await wait(MESSAGES_POLLING_INTERVAL)
    expect(isListed('m1')).toBe(true)
    expect(screen.getByText(/pueden estar desactualizados/i)).toBeInTheDocument()
    await wait(MESSAGES_POLLING_INTERVAL)
    expect(screen.queryByText(/pueden estar desactualizados/i)).toBeNull()
  })

  it('hides the previous messages when another page fails', async () => {
    await open('/messages')
    endpoints.getMessages.mockRejectedValueOnce(new Error())
    await goToPage(2)
    expect(isListed('m1')).toBe(false)
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('marks a message as read once, without loading the page again', async () => {
    stored[0].isRead = false
    stored[1].isRead = false
    await open('/messages')
    fireEvent.click(screen.getByText(/· m1$/))
    await settle()
    expect(counter()).toBe('1')
    fireEvent.click(screen.getByText(/· m1$/))
    await settle()
    expect(endpoints.markMessagesAsRead).toHaveBeenCalledTimes(1)
    expect(requestedPages()).toEqual([1])
  })

  it('marks the messages of every page as read', async () => {
    stored[0].isRead = false
    stored[30].isRead = false
    await open('/messages')
    await click('Marcar todos como leídos')
    expect(endpoints.markMessagesAsRead).toHaveBeenCalledWith({ all: true })
    expect(counter()).toBe('0')
  })

  it('does not undo a change of the player with an older answer', async () => {
    stored[0].isRead = false
    await open('/messages')
    const late = deferred()
    const old = getPage(1)
    endpoints.getMessages.mockReturnValueOnce(late.answer)
    await wait(MESSAGES_POLLING_INTERVAL)
    fireEvent.click(screen.getByText(/· m1$/))
    await settle()
    await late.send(old)
    expect(requestedPages()).toEqual([1, 1, 1])
    expect(counter()).toBe('0')
  })

  it('fills the page after deleting a message', async () => {
    stored[0].isRead = false
    await open('/messages')
    fireEvent.click(screen.getByText(/· m1$/))
    await settle()
    await click('Borrar mensaje')
    expect(endpoints.deleteMessages).toHaveBeenCalledWith(['m1'])
    expect(isListed('m1')).toBe(false)
    expect(isListed('m21')).toBe(true)
    expect(requestedPages()).toEqual([1, 1])
  })

  it('goes to the last page when its messages are deleted, until the inbox is empty', async () => {
    stored = newMessages(21)
    await open('/messages')
    await goToPage(2)
    fireEvent.click(screen.getByText(/· m21$/))
    await click('Borrar mensaje')
    expect(requestedPages()).toEqual([1, 2, 2, 1])
    expect(screen.getByText('20 mensajes · Página 1 de 1')).toBeInTheDocument()
    expect(isListed('m20')).toBe(true)

    stored = newMessages(1)
    await wait(MESSAGES_POLLING_INTERVAL)
    fireEvent.click(screen.getByText(/· m1$/))
    await click('Borrar mensaje')
    expect(screen.getByText('No tienes mensajes')).toBeInTheDocument()
  })

  it('can repeat a deletion that failed', async () => {
    endpoints.deleteMessages.mockRejectedValueOnce(new Error())
    await open('/messages')
    fireEvent.click(screen.getByText(/· m1$/))
    await click('Borrar mensaje')
    expect(isListed('m1')).toBe(true)
    await click('Borrar mensaje')
    expect(isListed('m1')).toBe(false)
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull()
  })
})
