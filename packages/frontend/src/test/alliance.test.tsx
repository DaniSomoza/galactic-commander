import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import GameAlliancePage from '../pages/game/GameAlliancePage'
import AllianceInvitation from '../components/alliance/AllianceInvitation'
import { TranslationsProvider } from '../store/TranslationContext'
import { readAlliance, submitAlliance } from '../endpoints/game/allianceEndpoints'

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
    expect(submitAlliance).toHaveBeenCalledWith({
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
        onAccepted={vi.fn()}
        message={{
          type: 'ALLIANCE_INVITATION',
          messageId: 'm',
          createdAt: Date.now(),
          isRead: true,
          data: {
            sender: 'Guest',
            accepted: false,
            name: 'Other',
            expired: false,
            expiresAt: 1700000000000
          }
        }}
      />
    </TranslationsProvider>
  )
  expect(await screen.findByText(/Para aceptar/)).toBeInTheDocument()
  expect(screen.queryByText('Aceptar invitación')).toBeNull()
})

test('accepts a live invitation using only the recipient message reference', async () => {
  vi.mocked(readAlliance).mockResolvedValue(null)
  const onAccepted = vi.fn()
  render(
    <TranslationsProvider>
      <AllianceInvitation
        onAccepted={onAccepted}
        message={{
          type: 'ALLIANCE_INVITATION',
          messageId: 'mine',
          createdAt: Date.now(),
          isRead: true,
          data: {
            sender: 'Guest',
            accepted: false,
            name: 'Other',
            expired: false,
            expiresAt: 1700000000000
          }
        }}
      />
    </TranslationsProvider>
  )
  const accept = screen.getByText('Aceptar invitación')
  await waitFor(() => expect(accept).toBeEnabled())
  fireEvent.click(accept)
  expect(await screen.findByText('Invitación aceptada')).toBeInTheDocument()
  expect(submitAlliance).toHaveBeenCalledWith({ action: 'accept', messageId: 'mine' })
  expect(onAccepted).toHaveBeenCalledTimes(1)
})

test('cancelling removal never switches the dialog to disband during exit', async () => {
  vi.mocked(readAlliance).mockResolvedValue(alliance)
  render(
    <TranslationsProvider>
      <GameAlliancePage />
    </TranslationsProvider>
  )
  fireEvent.click(await screen.findByText('Expulsar'))
  fireEvent.click(screen.getByText('Cancelar'))
  expect(screen.queryByText(/¿Disolver/)).toBeNull()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(submitAlliance).not.toHaveBeenCalled()
})

test('the pencil opens the description editor and cancellation discards the draft', async () => {
  vi.mocked(readAlliance).mockResolvedValue(alliance)
  render(
    <TranslationsProvider>
      <GameAlliancePage />
    </TranslationsProvider>
  )
  const pencil = await screen.findByRole('button', { name: 'Editar descripción' })
  expect(screen.queryByRole('textbox', { name: 'Descripción' })).toBeNull()
  fireEvent.click(pencil)
  fireEvent.change(screen.getByRole('textbox', { name: 'Descripción' }), {
    target: { value: 'draft' }
  })
  fireEvent.click(screen.getByText('Cancelar'))
  expect(screen.getByText('Hola')).toBeInTheDocument()
  expect(submitAlliance).not.toHaveBeenCalled()
})

test('missing players show an inline error until the recipient changes', async () => {
  vi.mocked(readAlliance).mockResolvedValue(alliance)
  vi.mocked(submitAlliance).mockRejectedValueOnce({
    isAxiosError: true,
    response: { data: { details: { code: 'ALLY_NOT_FOUND' } } }
  })
  render(
    <TranslationsProvider>
      <GameAlliancePage />
    </TranslationsProvider>
  )
  const input = await screen.findByLabelText('Nombre del jugador')
  fireEvent.change(input, { target: { value: 'Missing' } })
  fireEvent.click(screen.getByText('Invitar'))
  expect(await screen.findByText('El jugador no existe.')).toBeInTheDocument()
  fireEvent.change(input, { target: { value: 'Other' } })
  expect(screen.queryByText('El jugador no existe.')).toBeNull()
})

test('alliance names reject mixed alphabets', async () => {
  vi.mocked(readAlliance).mockResolvedValue(null)
  render(
    <TranslationsProvider>
      <GameAlliancePage />
    </TranslationsProvider>
  )
  const input = await screen.findByRole('textbox')
  const submit = screen.getByRole('button', { name: 'Crear alianza' })
  fireEvent.change(input, { target: { value: 'Pirаtes' } })
  expect(submit).toBeDisabled()
  fireEvent.change(input, { target: { value: 'Pirates' } })
  expect(submit).toBeEnabled()
})
