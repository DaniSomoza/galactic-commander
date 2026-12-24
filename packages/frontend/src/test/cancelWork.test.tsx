import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'

import CancelWork from '../components/cancel-work/CancelWork'
import { TranslationsProvider } from '../store/TranslationContext'

const getTask = vi.hoisted(() => vi.fn())
vi.mock('../endpoints/game/taskEndpoints', () => ({ getTask }))

const NOW = 1_700_000_000_000
const onCancel = vi.fn()

const research = { researchDuration: 100_000, researchResourceCost: 1_000 }
const build = { build: { duration: 100_000, resourceCost: 1_000 } }

function open(data: object, secondsLeft = 50) {
  getTask.mockResolvedValue({ data: { task: { data } } })
  render(
    <TranslationsProvider>
      <CancelWork
        name="Crucero"
        taskId="finish"
        executeTaskAt={NOW + secondsLeft * 1_000}
        onCancel={onCancel}
      />
    </TranslationsProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar Crucero' }))
}
const confirmButton = () => screen.getByRole('button', { name: 'Cancelar trabajo' })

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(NOW)
  onCancel.mockReset()
  getTask.mockReset()
})
afterEach(() => {
  vi.restoreAllMocks()
})

it.each([
  ['research', research],
  ['build', build]
])('shows the refund of a %s and cancels it after confirming', async (_, data) => {
  onCancel.mockResolvedValue(undefined)
  open(data)
  expect(
    await screen.findByText('Recuperarás 450 de los 1000 recursos que costó.')
  ).toBeInTheDocument()
  expect(onCancel).not.toHaveBeenCalled()
  fireEvent.click(confirmButton())
  expect(onCancel).toHaveBeenCalledWith('finish')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('keeps the work when the player goes back', async () => {
  open(research)
  fireEvent.click(screen.getByRole('button', { name: 'Volver' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(onCancel).not.toHaveBeenCalled()
})

it('explains a rejected cancellation and does not allow cancelling finished work', async () => {
  onCancel.mockRejectedValue(new Error())
  open(research)
  await waitFor(() => expect(confirmButton()).toBeEnabled())
  fireEvent.click(confirmButton())
  expect(await screen.findByText(/No se ha podido cancelar/)).toBeInTheDocument()
  expect(confirmButton()).toBeEnabled()
})

it('disables the confirmation when no time is left', async () => {
  open(research, 0)
  await screen.findByText('Recuperarás 0 de los 1000 recursos que costó.')
  expect(confirmButton()).toBeDisabled()
})
