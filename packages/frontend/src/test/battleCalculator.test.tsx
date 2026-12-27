import 'fake-indexeddb/auto'
import { simulationHistory } from '../pages/tools/simulationHistory'
import InboxBattleReport from '../components/battle/InboxBattleReport'
import BattleSummary from '../components/battle/BattleSummary'
import { customUnit } from '../pages/tools/scenario'
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import resolveBattle, { type PublicBattleResult } from 'game-engine/src/domain/combat/resolveBattle'
import type { Force } from 'game-engine/src/domain/combat/combat'
import BattleCalculator from '../pages/tools/BattleCalculatorPage'
import { TranslationsProvider } from '../store/TranslationContext'

vi.mock('../store/PlayerContext', () => ({
  usePlayer: () => ({ player: { user: { username: 'tester' } } })
}))
vi.mock('../store/GameInfoContext', () => ({
  useGameInfo: () => ({
    races: [
      {
        name: 'Pirates',
        bonus: { FLEET_ATTACK_BONUS: 10 },
        units: [
          { name: 'Secret', isSpecial: true, type: 'SPACESHIP' },
          {
            name: 'Ace',
            type: 'TROOP',
            subtype: 'INFANTRY',
            isHero: true,
            bonus: { FLEET_ATTACK_BONUS: 30 },
            stats: { attack: 5, health: 1, shield: 0 },
            resourceCost: 10
          },
          {
            name: 'Laser',
            type: 'DEFENSE',
            subtype: 'ORBITAL_DEFENSE',
            stats: { attack: 1, health: 1, shield: 0 },
            resourceCost: 1
          },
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
const archive = simulationHistory('battle.grouped.tester')
async function latest() {
  await waitFor(async () => expect(await archive.list()).toHaveLength(1))
  return (await archive.read((await archive.list())[0]))!
}
afterEach(async () => {
  vi.unstubAllGlobals()
  await archive.clear()
})
test('runs a custom scenario, hides secret units and restores local results', async () => {
  vi.stubGlobal('Worker', LocalWorker)
  const view = (
    <TranslationsProvider>
      <BattleCalculator />
    </TranslationsProvider>
  )
  const { unmount } = render(view)
  const defense = within(screen.getByRole('region', { name: 'Bando defensor' }))
  fireEvent.click(defense.getByText('Naves'))
  expect(screen.queryByText('Secret')).toBeNull()
  fireEvent.click(defense.getByRole('button', { name: 'Scout' }))
  fireEvent.click(screen.getAllByText(/Unidad personalizada/)[1])
  fireEvent.change(screen.getByLabelText('Unidad'), { target: { value: 'Aurora' } })
  fireEvent.click(screen.getByText('Simular batalla'))
  expect(screen.getByText('Resultado de la simulación')).toBeInTheDocument()
  expect(screen.getAllByText('Aurora')[0]).toBeInTheDocument()
  expect(JSON.stringify(await latest())).not.toContain('Secret')
  unmount()
  render(view)
  fireEvent.click(await screen.findByRole('button', { name: /Victoria · Bando atacante 1/ }))
  expect(await screen.findByDisplayValue('Aurora')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Borrar historial'))
  await waitFor(async () => expect(await archive.list()).toHaveLength(0))
}, 15000)

test('groups allies and restricts defenses to the defending side', () => {
  render(
    <TranslationsProvider>
      <BattleCalculator />
    </TranslationsProvider>
  )
  const defense = within(screen.getByRole('region', { name: 'Bando defensor' }))
  const attack = within(screen.getByRole('region', { name: 'Bando atacante 1' }))
  expect(attack.queryByText('Defensas')).toBeNull()
  fireEvent.click(defense.getByText('Defensas'))
  fireEvent.change(defense.getByLabelText('Cantidad · Laser'), { target: { value: '4' } })
  fireEvent.click(defense.getByText('Tropas'))
  fireEvent.click(defense.getByText(/Defensas · 4/))
  expect(defense.getByLabelText('Cantidad · Laser')).toHaveValue(4)
  fireEvent.click(defense.getByText('Resumir'))
  expect(defense.getByText('Laser × 4')).toBeInTheDocument()
  fireEvent.click(defense.getByText('Editar unidades'))
  fireEvent.click(attack.getByText(/Agregar jugador/))
  expect(attack.getAllByLabelText('Jugador')).toHaveLength(2)
  fireEvent.click(screen.getByText(/Agregar bando atacante/))
  expect(screen.getByRole('region', { name: 'Bando atacante 2' })).toBeInTheDocument()
}, 15000)

test('a hero toggles once and combines with manual and race bonuses in the worker', async () => {
  vi.stubGlobal('Worker', LocalWorker)
  render(
    <TranslationsProvider>
      <BattleCalculator />
    </TranslationsProvider>
  )
  const defense = within(screen.getByRole('region', { name: 'Bando defensor' }))
  const attack = within(screen.getByRole('region', { name: 'Bando atacante 1' }))
  const hero = defense.getByRole('button', { name: 'Ace' })
  expect(defense.queryByLabelText('Cantidad · Ace')).toBeNull()
  fireEvent.click(hero)
  expect(defense.getByText('+40% Ataque de naves')).toBeInTheDocument()
  fireEvent.click(defense.getByText(/Bonificaciones adicionales/))
  fireEvent.change(await defense.findByLabelText(/Ataque de naves/), { target: { value: '50' } })
  expect(defense.getByText('+90% Ataque de naves')).toBeInTheDocument()
  fireEvent.click(hero)
  expect(defense.getByText('+60% Ataque de naves')).toBeInTheDocument()
  fireEvent.click(hero)
  fireEvent.click(defense.getByText('Naves'))
  fireEvent.change(defense.getByLabelText('Cantidad · Scout'), { target: { value: '3' } })
  fireEvent.click(attack.getByRole('button', { name: 'Ace' }))
  fireEvent.click(screen.getByText('Simular batalla'))
  const { result } = await latest()
  expect(result.stacks).toMatchObject([
    { initial: 1, origins: [{ landing: false }] },
    { initial: 3, unit: { attack: 19 } },
    { initial: 1, origins: [{ landing: true }] }
  ])
}, 15000)

test('explains points earned by a defeated player and lists casualties by turn', async () => {
  const troop = { ...customUnit().unit, role: 'troop' as const, health: 10, cost: 25 }
  const result = resolveBattle(
    ['Ana', 'Leo'].map((player, i) => ({
      player,
      side: player,
      source: 'F' + i,
      landing: false,
      bonuses: [],
      units: [
        {
          unit: { ...troop, name: i ? 'Cadete' : 'Oficial', attack: i ? 10 : 23 },
          amount: i ? 3 : 1
        }
      ]
    })),
    42
  )
  render(
    <TranslationsProvider>
      <BattleSummary report={{ result, planet: '', claims: [], observers: [] }} />
    </TranslationsProvider>
  )
  expect(screen.getByText('Cadete × 2')).toBeInTheDocument()
  expect(screen.getByText('+50 Puntos')).toBeInTheDocument()
  expect(screen.getByText(/Leo perdió 2 × Cadete/)).toBeInTheDocument()
  expect(screen.getByText(/Ana perdió 1 × Oficial/)).toBeInTheDocument()
  fireEvent.click(screen.getByText(/Detalle por turno/))
  fireEvent.click(screen.getByText('Ver impactos (2)'))
  expect(await screen.findByText('Salva 1')).toBeInTheDocument()
  expect(screen.getAllByRole('img', { name: 'Oficial' })).toHaveLength(2)
  expect(screen.getAllByRole('img', { name: 'Cadete' })).toHaveLength(2)
  expect(screen.getByText('Sobreviven 1 de 3')).toBeInTheDocument()
  expect(screen.getByText('Grupo destruido')).toBeInTheDocument()
  expect(screen.getByText(/Unidad dañada .*7\/10/)).toBeInTheDocument()
})

test('accepts a million ships and enforces the limit across both sides', () => {
  vi.stubGlobal('Worker', LocalWorker)
  render(
    <TranslationsProvider>
      <BattleCalculator />
    </TranslationsProvider>
  )
  const fields = ['Bando defensor', 'Bando atacante 1'].map((name) => {
    const side = within(screen.getByRole('region', { name }))
    fireEvent.click(side.getByText('Naves'))
    const field = side.getByLabelText('Cantidad · Scout')
    fireEvent.change(field, { target: { value: '500000' } })
    expect(field).toHaveValue(500000)
    return field
  })
  const simulate = screen.getByText('Simular batalla')
  fireEvent.change(fields[0], { target: { value: '500001' } })
  expect(simulate).toBeDisabled()
  fireEvent.change(fields[0], { target: { value: '500000' } })
  fireEvent.click(simulate)
  expect(screen.getByText('Resultado de la simulación')).toBeInTheDocument()
}, 15000)

test('loads the entire inbox report once and browses turns locally', async () => {
  const { default: Api } = await import('../endpoints/Api')
  const result = resolveBattle(
    ['Ana', 'Leo'].map((player) => ({
      player,
      side: player,
      source: 'G0',
      landing: false,
      bonuses: [],
      units: [{ unit: { ...customUnit().unit, name: 'Cadete', attack: 20, health: 30 }, amount: 1 }]
    })),
    42
  )
  const { players, winner, reason, rounds, awards, captures } = result
  const stacks = result.stacks.map(({ player, side, unit, initial, alive, kills, points }) => ({
    player,
    side,
    unit,
    initial,
    alive,
    kills,
    points
  }))
  const get = vi.spyOn(Api.axiosInstance, 'get').mockResolvedValueOnce({
    data: {
      planet: 'Base',
      claims: [],
      observers: [],
      result: { players, winner, reason, rounds, awards, captures, stacks }
    }
  })
  const reportId = '123456789012345678901234'
  render(
    <TranslationsProvider>
      <InboxBattleReport reportId={reportId} />
    </TranslationsProvider>
  )
  fireEvent.click(await screen.findByText(/Detalle por turno/))
  fireEvent.click(screen.getAllByText('Ver impactos (2)')[0])
  expect(screen.getByText('Salva 1')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Ver impactos (2)'))
  expect(await screen.findByText('Salva 1')).toBeInTheDocument()
  expect(get).toHaveBeenCalledTimes(1)
  expect(get).toHaveBeenCalledWith(
    expect.stringContaining('/battle-reports/' + reportId),
    expect.objectContaining({ signal: expect.any(AbortSignal) })
  )
  get.mockRestore()
})

test('shows the organic ships that come back in each turn', () => {
  const force = (player: string, organic: boolean): Force => ({
    player,
    side: player,
    source: player,
    landing: false,
    bonuses: [],
    units: [
      {
        unit: { ...customUnit().unit, name: player, attack: 20, health: 100, organic },
        amount: 100
      }
    ]
  })
  const result = resolveBattle([force('Hive', true), force('Fleet', false)], 3)
  render(
    <TranslationsProvider>
      <BattleSummary report={{ planet: '', observers: [], claims: [], result }} />
    </TranslationsProvider>
  )
  const [{ revived }] = result.rounds[0].regeneration
  expect(revived).toBeGreaterThan(0)
  expect(
    screen.getAllByText(new RegExp(`Hive.*${revived} de vuelta al combate`)).length
  ).toBeGreaterThan(0)
})

test('counts only the final losses of the ships that come back', () => {
  const { unit } = customUnit()
  const [hive, fleet] = ['Hive', 'Fleet'].map((player) => ({
    player,
    side: player,
    unit: { ...unit, name: player },
    initial: 10,
    alive: player === 'Hive' ? 4 : 10,
    kills: player === 'Hive' ? 0 : 6,
    points: player === 'Hive' ? 0 : 600
  }))
  const round = { volleys: [], impacts: 0, damage: 0, absorbed: 0, recovered: 0, lost: 0 }
  const result = {
    players: [hive, fleet].map(({ player, side }) => ({ player, side, bonuses: [] })),
    stacks: [hive, fleet],
    rounds: [
      {
        ...round,
        turn: 1,
        casualties: { 0: 5 },
        regeneration: [{ group: 0, shield: 0, health: 200, revived: 2 }]
      },
      { ...round, turn: 2, casualties: { 0: 3 }, regeneration: [] }
    ],
    awards: [{ player: 'Fleet', unit: 'Hive', quantity: 6, points: 600 }],
    captures: [{ player: 'Fleet', unit: 'Hive', amount: 2 }],
    winner: null,
    reason: 'limit'
  } as unknown as PublicBattleResult
  render(
    <TranslationsProvider>
      <BattleSummary report={{ planet: '', observers: [], claims: [], result }} />
    </TranslationsProvider>
  )
  const totals = (label: string) =>
    screen.getAllByText(label).map(({ nextSibling }) => nextSibling?.textContent)
  // the totals of each player, and their only group
  expect(totals('Pérdidas propias')).toEqual(['6', '0'])
  expect(totals('Supervivientes')).toEqual(['4', '4 / 10', '10', '10 / 10'])
  expect(totals('Bajas causadas')).toEqual(['0', '0', '6', '6'])
  expect(screen.getByText('Hive × 6')).toBeInTheDocument()
  expect(screen.getAllByText('Naves capturadas')).toHaveLength(1)
  expect(screen.getByText('Hive × 2')).toBeInTheDocument()
  expect(screen.getByText('+600 Puntos')).toBeInTheDocument()

  expect(screen.getByText('Hive perdió 5 × Hive')).toBeInTheDocument()
  expect(screen.getByText('Hive perdió 3 × Hive')).toBeInTheDocument()
  expect(screen.getByText(/2 de vuelta al combate/)).toBeInTheDocument()
  expect(screen.getByText(/no están en los totales ni dan puntos/)).toBeInTheDocument()
})

test('simulates custom airborne troops', async () => {
  vi.stubGlobal('Worker', LocalWorker)
  render(
    <TranslationsProvider>
      <BattleCalculator />
    </TranslationsProvider>
  )
  const defense = within(screen.getByRole('region', { name: 'Bando defensor' }))
  fireEvent.click(defense.getByText('Defensas'))
  fireEvent.change(defense.getByLabelText('Cantidad · Laser'), { target: { value: '1' } })
  fireEvent.click(screen.getAllByText(/Unidad personalizada/)[1])
  fireEvent.change(screen.getByLabelText('Unidad'), { target: { value: 'Paracaidista' } })
  fireEvent.mouseDown(screen.getByLabelText('Tipo'))
  fireEvent.click(screen.getByRole('option', { name: 'Tropa' }))
  fireEvent.click(screen.getByLabelText('Aerotransportada'))
  fireEvent.click(screen.getByText('Simular batalla'))

  // the enemy only has an orbital defense, which cannot hit them
  const { result } = await latest()
  expect(result.rounds.map(({ turn }) => turn)).toEqual([1])
  expect(result.stacks.find(({ unit }) => unit.airborne)).toMatchObject({ alive: 1, kills: 1 })
  expect(screen.getByText(/· Aerotransportada/)).toBeInTheDocument()
}, 15000)
