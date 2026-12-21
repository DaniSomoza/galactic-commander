import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import GameAlliancePage from '../pages/game/GameAlliancePage'
import AllianceInvitation from '../components/alliance/AllianceInvitation'
import { TranslationsProvider } from '../store/TranslationContext'
import { readAlliance, submitAlliance } from '../endpoints/game/allianceEndpoints'

vi.mock('../store/GameInfoContext', () => ({
  useGameInfo: () => ({ selectedUniverse: { name: 'local' } })
}))
vi.mock('../endpoints/game/allianceEndpoints', () => ({
  readAlliance: vi.fn(),
  submitAlliance: vi.fn()
}))
const alliance = {
  id: 'a',
  name: 'Orion',
  cover: '',
  isFounder: true,
  description: '**Hola** _equipo_ <img>',
  members: [
    { username: 'Guest', points: 20, founder: false },
    { username: 'Admin', points: 0, founder: true }
  ]
}
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(submitAlliance).mockResolvedValue(null)
})
test('renders safe formatting and requires explicit confirmation before expulsion', async () => {
  vi.mocked(readAlliance).mockResolvedValue(alliance)
  render(
    <TranslationsProvider>
      <GameAlliancePage />
    </TranslationsProvider>
  )
  expect((await screen.findByText('Hola')).tagName).toBe('STRONG')
  expect(screen.getByText('equipo').tagName).toBe('EM')
  expect(screen.queryByRole('img')).toBeNull()
  fireEvent.click(screen.getByText('Expulsar'))
  expect(submitAlliance).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Confirmar'))
  await waitFor(() =>
    expect(submitAlliance).toHaveBeenCalledWith('local', {
      action: 'kick',
      allianceId: 'a',
      target: 'Guest'
    })
  )
})
test('members can leave but cannot manage the alliance', async () => {
  vi.mocked(readAlliance).mockResolvedValue({ ...alliance, isFounder: false })
  render(
    <TranslationsProvider>
      <GameAlliancePage />
    </TranslationsProvider>
  )
  expect(await screen.findByText('Salir de la alianza')).toBeInTheDocument()
  expect(screen.queryByText('Expulsar')).toBeNull()
  expect(screen.queryByText('Subir portada')).toBeNull()
  expect(screen.queryByText('Invitar')).toBeNull()
})
test('a player already in another alliance can read an invitation but cannot accept', async () => {
  vi.mocked(readAlliance).mockResolvedValue(alliance)
  render(
    <TranslationsProvider>
      <AllianceInvitation
        message={{
          type: 'ALLIANCE_INVITATION',
          messageId: 'm',
          createdAt: Date.now(),
          isRead: true,
          data: { sender: 'Guest', accepted: false, name: 'Other', expiresAt: Date.now() + 60000 }
        }}
      />
    </TranslationsProvider>
  )
  expect(await screen.findByText(/Para aceptar/)).toBeInTheDocument()
  expect(screen.queryByText('Aceptar invitación')).toBeNull()
})

test('accepts a live invitation using only the recipient message reference', async () => {
  vi.mocked(readAlliance).mockResolvedValue(null)
  render(
    <TranslationsProvider>
      <AllianceInvitation
        message={{
          type: 'ALLIANCE_INVITATION',
          messageId: 'mine',
          createdAt: Date.now(),
          isRead: true,
          data: { sender: 'Guest', accepted: false, name: 'Other', expiresAt: Date.now() + 60000 }
        }}
      />
    </TranslationsProvider>
  )
  const accept = screen.getByText('Aceptar invitación')
  await waitFor(() => expect(accept).toBeEnabled())
  fireEvent.click(accept)
  expect(await screen.findByText('Invitación aceptada')).toBeInTheDocument()
  expect(submitAlliance).toHaveBeenCalledWith('local', { action: 'accept', messageId: 'mine' })
})
