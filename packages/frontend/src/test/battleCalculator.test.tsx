import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import resolveBattle from 'game-engine/src/domain/combat/resolveBattle'
import type { Force } from 'game-engine/src/domain/combat/combat'
import BattleCalculator from '../pages/tools/BattleCalculatorPage'
import { TranslationsProvider } from '../store/TranslationContext'

vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({ player: { user: { username: 'tester' }, universeId: 'local' } })
}))
vi.mock('../store/GameInfoContext', () => ({
  useGameInfo: () => ({
    races: [
      {
        name: 'Pirates',
        bonus: { FLEET_ATTACK_BONUS: 10 },
        units: [
          { name: 'Secret', isSpecial: true },
          {
            name: 'Scout',
            type: 'SPACESHIP',
            subtype: 'PROBE',
            stats: { attack: 10, health: 1, shield: 0 },
            resourceCost: 10
          }
        ]
      }
    ]
  })
}))
class LocalWorker {
  onmessage?: (e: { data: ReturnType<typeof resolveBattle> }) => void
  postMessage({ forces, seed }: { forces: Force[]; seed: number }) {
    this.onmessage?.({ data: resolveBattle(forces, seed) })
  }
  terminate() {}
}
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})
test('runs a custom scenario, hides secret units and restores local results', () => {
  vi.stubGlobal('Worker', LocalWorker)
  const view = (
    <TranslationsProvider>
      <BattleCalculator />
    </TranslationsProvider>
  )
  const { unmount } = render(view)
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: 'Añadir unidad base' })[0])
  expect(screen.queryByText('Secret')).toBeNull()
  fireEvent.click(screen.getByText('Scout'))
  fireEvent.click(screen.getAllByText(/Unidad personalizada/)[1])
  fireEvent.change(screen.getByLabelText('Unidad'), { target: { value: 'Aurora' } })
  fireEvent.click(screen.getByText('Simular batalla'))
  expect(screen.getByText('Resultado de la simulación')).toBeInTheDocument()
  expect(screen.getByText('Aurora')).toBeInTheDocument()
  expect(localStorage.getItem('battle.v1.local.tester')).not.toContain('Secret')
  unmount()
  render(view)
  fireEvent.click(screen.getByText(/Victoria del bando 2/))
  expect(screen.getByDisplayValue('Aurora')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Borrar historial'))
  expect(localStorage.getItem('battle.v1.local.tester')).toBe('[]')
}, 15000)
