import FLEET_ERRORS from 'game-engine/src/domain/errors/fleetErrors'
import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'

import { MessageType } from 'game-api-microservice/src/types/Message'
import { UnitType } from 'game-api-microservice/src/types/Unit'

import { TranslationsProvider } from '../store/TranslationContext'
import ExplorationReport from '../components/exploration-report/ExplorationReport'
import MessagesInbox from '../components/messages-inbox/MessagesInbox'
import ConquestMessage from '../components/conquest/ConquestMessage'
import FleetErrorMessage from '../components/fleet-error-message/FleetErrorMessage'

const testUnit: UnitType = {
  name: 'SPACESHIP_PIRATE_CRUISER_NAME',
  description: 'SPACESHIP_PIRATE_CRUISER_DESCRIPTION',
  raceName: 'PIRATES_RACE_NAME',
  type: 'SPACESHIP',
  subtype: 'CRUISER',
  resourceCost: 1_000,
  energyCost: 50,
  buildBaseTime: 200_000,
  stats: {
    attack: 100,
    shield: 50,
    health: 300,
    speed: 2_000,
    cargo: 1_000,
    starFighterCapacity: 0,
    troopsCapacity: 10
  },
  isHero: false,
  isInvisible: false,
  isOrganic: false,
  isCapturable: true,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: false,
  hasShieldPiercing: false,
  requirements: { researches: [] },
  specials: [],
  bonus: {}
}

function createTestMessage(
  messageId: string,
  isRead: boolean,
  options: { withOwner?: boolean; withUnits?: boolean; invisibleUnits?: number } = {}
): MessageType<'EXPLORATION_REPORT_MESSAGE'> {
  return {
    messageId,
    type: 'EXPLORATION_REPORT_MESSAGE',
    isRead,
    createdAt: new Date(2024, 0, 1, 10, 0, 0).getTime(),
    data: {
      fleetId: 'fleet_id',
      fromPlanetCoordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 },
      exploredAt: new Date(2024, 0, 1, 10, 0, 0).getTime(),
      planet: {
        name: 'Test planet',
        imgUrl: '/planets/planet_1.jpg',
        coordinates: { galaxy: 1, sector: 2, system: 3, planet: 4 },
        resources: 12_345,
        resourceQuality: 80,
        isSpecial: false,
        isPrincipal: true,
        isUnderConquer: false,
        specials: [],
        owner: options.withOwner
          ? { playerId: 'owner_id', username: 'owner_username', raceName: 'PIRATES_RACE_NAME' }
          : null
      },
      units: options.withUnits
        ? [
            {
              playerId: 'owner_id',
              username: 'owner_username',
              raceName: 'PIRATES_RACE_NAME',
              units: [{ unit: testUnit, amount: 7 }],
              invisibleUnits: options.invisibleUnits || 0
            }
          ]
        : []
    }
  }
}

describe('exploration report', () => {
  it('shows the planet info of the exploration report', () => {
    const message = createTestMessage('1', false, { withOwner: true, withUnits: true })

    render(
      <TranslationsProvider>
        <ExplorationReport report={message.data} />
      </TranslationsProvider>
    )

    expect(screen.getByText('Informe de exploración: Test planet [1:2:3:4]')).toBeInTheDocument()
    expect(screen.getByText('12.345')).toBeInTheDocument()
    expect(screen.getByText('80%')).toBeInTheDocument()
    expect(screen.getByText('Planeta principal')).toBeInTheDocument()
    expect(screen.getByText('owner_username (piratas)')).toBeInTheDocument()
    expect(screen.getByText(/Unidades de owner_username/)).toBeInTheDocument()
    expect(screen.queryByText('No se han detectado unidades en el planeta')).not.toBeInTheDocument()
    expect(screen.queryByTestId('unknown-unit-card')).not.toBeInTheDocument()
  })

  it('shows the invisible units as unknown units', () => {
    const message = createTestMessage('1', false, {
      withOwner: true,
      withUnits: true,
      invisibleUnits: 2
    })

    render(
      <TranslationsProvider>
        <ExplorationReport report={message.data} />
      </TranslationsProvider>
    )

    expect(screen.getAllByTestId('unknown-unit-card')).toHaveLength(2)
    expect(screen.getAllByText('Unidad camuflada')).toHaveLength(2)
    expect(screen.getAllByText('???')).toHaveLength(2)
  })

  it.each([
    ['of a player of another race', 'HUMANS_RACE_NAME', 1],
    ['of a player of the same race', 'PIRATES_RACE_NAME', 0],
    ['of an independent garrison', 'INDEPENDENT_GARRISON', 0]
  ])('marks the captured ships %s', (_, raceName, marks) => {
    const { data } = createTestMessage('1', false, { withUnits: true })

    render(
      <TranslationsProvider>
        <ExplorationReport
          report={{ ...data, units: data.units.map((units) => ({ ...units, raceName })) }}
        />
      </TranslationsProvider>
    )

    expect(screen.queryAllByLabelText('Nave capturada')).toHaveLength(marks)
  })

  it('shows the empty planet info', () => {
    const message = createTestMessage('1', false)

    render(
      <TranslationsProvider>
        <ExplorationReport report={message.data} />
      </TranslationsProvider>
    )

    expect(screen.getByText('Sin propietario')).toBeInTheDocument()
    expect(screen.getByText('No se han detectado unidades en el planeta')).toBeInTheDocument()
  })
})

describe('messages inbox', () => {
  it('shows the empty inbox', () => {
    render(
      <TranslationsProvider>
        <MessagesInbox messages={[]} onSelectMessage={vi.fn()} />
      </TranslationsProvider>
    )

    expect(screen.getByText('No tienes mensajes')).toBeInTheDocument()
  })

  it('shows the messages and selects a message', () => {
    const onSelectMessage = vi.fn()
    const messages = [createTestMessage('1', false), createTestMessage('2', true)]

    render(
      <TranslationsProvider>
        <MessagesInbox messages={messages} onSelectMessage={onSelectMessage} />
      </TranslationsProvider>
    )

    const items = screen.getAllByText('Informe de exploración 1:2:3:4')
    expect(items).toHaveLength(2)

    fireEvent.click(items[1])

    expect(onSelectMessage).toHaveBeenCalledWith(messages[1])
  })
})

describe('fleet error message', () => {
  const fleetErrorMessage: MessageType<'FLEET_ERROR_MESSAGE'> = {
    messageId: '3',
    type: 'FLEET_ERROR_MESSAGE',
    isRead: false,
    createdAt: new Date(2024, 0, 1, 10, 0, 0).getTime(),
    data: {
      taskId: 'task_id',
      fleetType: 'EXPLORE_FLEET_TYPE',
      fromPlanetCoordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 },
      toPlanetCoordinates: { galaxy: 1, sector: 2, system: 3, planet: 4 },
      units: [{ unitName: 'SPACESHIP_PIRATE_RECON_DRONE_NAME', amount: 1 }],
      resources: 0,
      errorDetails: 'invalid units in the planet',
      failedAt: new Date(2024, 0, 1, 10, 0, 0).getTime()
    }
  }

  it('identifies a failed return in both the inbox and detail', () => {
    const message = {
      ...fleetErrorMessage,
      data: { ...fleetErrorMessage.data, errorDetails: FLEET_ERRORS.RETURN_STRANDED }
    }
    render(
      <TranslationsProvider>
        <>
          <MessagesInbox messages={[message]} onSelectMessage={vi.fn()} />
          <FleetErrorMessage fleetError={message.data} />
        </>
      </TranslationsProvider>
    )
    expect(screen.getAllByText('La flota se quedó en 1:2:3:4')).toHaveLength(2)
    expect(screen.getByText(/La flota no pudo regresar/)).toBeInTheDocument()
  })

  it('shows the translated fleet error', () => {
    render(
      <TranslationsProvider>
        <FleetErrorMessage fleetError={fleetErrorMessage.data} />
      </TranslationsProvider>
    )

    expect(
      screen.getByText('Tu flota (Explorar planeta) al planeta 1:2:3:4 no pudo partir')
    ).toBeInTheDocument()
    expect(
      screen.getByText('Motivo: no había unidades suficientes en el planeta de origen')
    ).toBeInTheDocument()
  })

  it.each([
    [
      FLEET_ERRORS.INVALID_FROM_PLANET,
      'La exploración automática se ha parado antes de ir a 1:2:3:4',
      'Motivo: el planeta de origen ya no es tuyo o no existe'
    ],
    [
      FLEET_ERRORS.NO_PLANETS_TO_EXPLORE,
      'La exploración automática ha terminado en 1:2:3:4',
      'Motivo: no quedan planetas sin explorar hasta el final del mapa'
    ]
  ])('explains the end of an automatic exploration: %s', (errorDetails, title, reason) => {
    const message = {
      ...fleetErrorMessage,
      data: { ...fleetErrorMessage.data, errorDetails, isAutomatic: true }
    }
    render(
      <TranslationsProvider>
        <>
          <MessagesInbox messages={[message]} onSelectMessage={vi.fn()} />
          <FleetErrorMessage fleetError={message.data} />
        </>
      </TranslationsProvider>
    )
    expect(screen.getAllByText(title)).toHaveLength(2)
    expect(screen.getByText(reason)).toBeInTheDocument()
  })

  it('shows the fleet error title in the inbox', () => {
    render(
      <TranslationsProvider>
        <MessagesInbox messages={[fleetErrorMessage]} onSelectMessage={vi.fn()} />
      </TranslationsProvider>
    )

    expect(screen.getByText('La flota a 1:2:3:4 no pudo partir')).toBeInTheDocument()
  })
})

describe('conquest messages', () => {
  function renderConquest(data: Partial<MessageType<'CONQUEST_MESSAGE'>['data']>) {
    const message: MessageType<'CONQUEST_MESSAGE'> = {
      messageId: 'conquest',
      type: 'CONQUEST_MESSAGE',
      isRead: false,
      createdAt: Date.now(),
      data: {
        planet: 'Target',
        coordinates: { galaxy: 1, sector: 2, system: 3, planet: 4 },
        conqueror: 'raider',
        endsAt: new Date(2024, 0, 1, 10, 0, 0).getTime(),
        status: 'STARTED',
        ...data
      }
    }
    render(
      <TranslationsProvider>
        <>
          <MessagesInbox messages={[message]} onSelectMessage={vi.fn()} />
          <ConquestMessage conquest={message.data} />
        </>
      </TranslationsProvider>
    )
  }

  it('warns about a conquest in the inbox and the detail', () => {
    renderConquest({})
    expect(screen.getAllByText('Ha empezado la conquista de 1:2:3:4')).toHaveLength(2)
    expect(screen.getByText(/raider está conquistando Target/)).toBeInTheDocument()
  })

  it('explains the failure only when the reason is received', () => {
    renderConquest({ status: 'FAILED', reason: 'NO_PLANET_SLOTS' })
    expect(screen.getAllByText('Ha fallado la conquista de 1:2:3:4')).toHaveLength(2)
    expect(screen.getByText('No tenías ningún hueco libre para planetas.')).toBeInTheDocument()
  })

  it('explains why a conquest did not start', () => {
    render(
      <TranslationsProvider>
        <FleetErrorMessage
          fleetError={{
            taskId: 'task_id',
            fleetType: 'CONQUEST_FLEET_TYPE',
            fromPlanetCoordinates: { galaxy: 1, sector: 1, system: 1, planet: 1 },
            toPlanetCoordinates: { galaxy: 1, sector: 2, system: 3, planet: 4 },
            units: [],
            resources: 0,
            errorDetails: FLEET_ERRORS.CONQUEST_ALREADY_ACTIVE,
            failedAt: Date.now()
          }}
        />
      </TranslationsProvider>
    )
    expect(screen.getByText('No ha empezado la conquista de 1:2:3:4')).toBeInTheDocument()
    expect(screen.getByText(/Tu bando ya está conquistando este planeta/)).toBeInTheDocument()
  })
})
