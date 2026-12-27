import { CONQUEST_DURATION } from '../../domain/conquest/conquestDuration'
import getConquestDenial from '../../domain/conquest/getConquestDenial'
import getConquestFailure from '../../domain/conquest/getConquestFailure'
import getConquestInterruption from '../../domain/conquest/getConquestInterruption'
import { PlanetPresence } from '../../domain/conquest/presence'
import FLEET_ERRORS from '../../domain/errors/fleetErrors'
import getPlanetLimit from '../../domain/fleets/getPlanetLimit'
import { ConquestMessageData } from '../../domain/types/IMessage'
import { IConquest } from '../../domain/types/IPlanet'
import { FINISH_CONQUEST_TASK_TYPE, FinishConquestTaskType } from '../../domain/types/ITask'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import getTaskModel from '../../infrastructure/mongodb/models/TaskModel'
import { findAllianceNames } from '../../infrastructure/mongodb/repositories/allianceRepository'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import playerRepository, {
  FlightPlayer
} from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import createConquestMessage from '../messages/createConquestMessage'
import createFleetErrorMessage, { FailedFleet } from '../messages/createFleetErrorMessage'
import addTaskResult from './addTaskResult'
import { createTask, ParentTask } from './taskFactory'
import { HeroDeparture } from './removePlanetHeroes'
import transferPlanet from './transferPlanet'

// A conquest fleet that has just arrived, as it was before any battle.
export type ConquestLanding = {
  task: ParentTask
  fleet: FailedFleet
}

type Survivors = { playerId: string | null; units: PlanetPresence['units'] }[]

type ConquestContext = {
  sideOf: (playerId: string) => string
  presenceByPlanetId: Map<string, PlanetPresence[]>
  playersById: Map<string, FlightPlayer>
}

// The units that remain on the planets, and the sides and players of their conquests.
// The number of reads does not depend on the number of planets.
export async function loadConquestContext(
  planets: IPlanetDocument[],
  landings: ConquestLanding[] = [],
  combatants: string[] = []
): Promise<ConquestContext> {
  const planetIds = planets.map((planet) => String(planet._id))
  const groups = [
    ...(await fleetRepository.findPresentUnits(planetIds)),
    ...(await playerUnitsRepository.findPresentUnits(planetIds))
  ]
  const contenders = new Set(landings.map(({ fleet }) => fleet.playerId))
  for (const { ownerId, conquests } of planets) {
    if (ownerId) {
      contenders.add(ownerId)
    }
    for (const { playerId } of conquests) {
      contenders.add(playerId)
    }
  }
  const occupants = groups.map(({ playerId }) => playerId)
  const alliances = await findAllianceNames([
    ...new Set([...contenders, ...occupants, ...combatants])
  ])
  const playersById = await playerRepository.findFlightPlayers([...contenders])

  // Player ids never start with a bracket, so a player cannot match an alliance.
  function sideOf(playerId: string) {
    const alliance = alliances.get(playerId)
    return alliance ? '[' + alliance + ']' : playerId
  }
  const presenceByPlanetId = new Map<string, PlanetPresence[]>(planetIds.map((id) => [id, []]))
  for (const { planetId, playerId, units } of groups) {
    presenceByPlanetId.get(planetId)!.push({ side: sideOf(playerId), units })
  }
  return { sideOf, presenceByPlanetId, playersById }
}

function situationOf(planet: IPlanetDocument, playerId: string, context: ConquestContext) {
  return {
    side: context.sideOf(playerId),
    ownerSide: planet.ownerId && context.sideOf(planet.ownerId),
    presence: context.presenceByPlanetId.get(String(planet._id))!
  }
}

export function findConquest(planet: IPlanetDocument, taskId: string) {
  return planet.conquests.find((conquest) => conquest.taskId === taskId)
}

// The countdown is over: the survivors of the final battle decide, whatever they do next.
// Returns the planets that the heroes of the previous owner left.
export async function finishConquest(
  planet: IPlanetDocument,
  conquest: IConquest,
  survivors: Survivors,
  context: ConquestContext,
  second: number
): Promise<HeroDeparture[]> {
  removeConquest(planet, conquest)
  const conqueror = context.playersById.get(conquest.playerId)
  if (!conqueror) {
    // The player no longer exists, so nobody can receive the planet.
    await notify(planet, conquest, context, second, { status: 'FAILED' })
    return []
  }
  const failure = getConquestFailure({
    ...situationOf(planet, conquest.playerId, context),
    presence: survivors.map(({ playerId, units }) => ({
      side: playerId && context.sideOf(playerId),
      units
    })),
    hasPlanetSlot: conqueror.planets.colonies.length < getPlanetLimit(conqueror)
  })
  if (failure) {
    await notify(planet, conquest, context, second, { status: 'FAILED', reason: failure })
    return []
  }
  await notify(planet, conquest, context, second, { status: 'SUCCEEDED' })
  const previousOwner = planet.ownerId ? (context.playersById.get(planet.ownerId) ?? null) : null
  const heroDepartures = await transferPlanet({
    planet,
    previousOwner,
    newOwner: conqueror,
    second
  })
  // Another conquest of the same second must see the slots that changed.
  conqueror.planets.colonies.push(planet)
  if (previousOwner) {
    previousOwner.planets.colonies = previousOwner.planets.colonies.filter(
      (colony) => !planet._id.equals(String(colony))
    )
  }
  return heroDepartures
}

// Cancels the conquests whose side has left the planet, died there or already controls it.
export async function cancelInterruptedConquests(
  planet: IPlanetDocument,
  context: ConquestContext,
  second: number
) {
  for (const conquest of [...planet.conquests]) {
    const reason = getConquestInterruption(situationOf(planet, conquest.playerId, context))
    if (reason) {
      removeConquest(planet, conquest)
      await taskRepository.cancelPendingTask(conquest.taskId, second)
      await notify(planet, conquest, context, second, { status: 'FAILED', reason })
    }
  }
}

// A change of members can leave a conquest without units, or its planet in friendly hands.
// Both depend on the side of the conqueror, so only the conquests of these players can change.
export async function cancelConquestsAfterAllianceChange(playerIds: string[], second: number) {
  await reviewConquests(await planetRepository.findPlanetsUnderConquestBy(playerIds), second)
}

// Losing a hero can also leave a conquest without units.
export async function cancelConquestsOnPlanets(planetIds: string[], second: number) {
  const planets = planetIds.length ? await planetRepository.findPlanetsByIds(planetIds) : []
  await reviewConquests(
    planets.filter(({ conquests }) => conquests.length),
    second
  )
}

async function reviewConquests(planets: IPlanetDocument[], second: number) {
  if (!planets.length) {
    return
  }
  const context = await loadConquestContext(planets)
  for (const planet of planets) {
    await cancelInterruptedConquests(planet, context, second)
    await planet.save()
  }
}

// Starts at most one conquest per side. The first task of the side decides who gets the planet.
export async function startConquests(
  planet: IPlanetDocument,
  landings: ConquestLanding[],
  context: ConquestContext,
  second: number,
  sidesAtOpening: string[]
) {
  const activeSides = [...sidesAtOpening]
  const beneficiaries = new Set<string>()
  const denied: { landing: ConquestLanding; error: string }[] = []
  for (const landing of landings) {
    const { playerId } = landing.fleet
    const denial = getConquestDenial({
      ...situationOf(planet, playerId, context),
      isPrincipal: planet.isPrincipal,
      activeSides
    })
    if (denial) {
      denied.push({ landing, error: FLEET_ERRORS[denial] })
      continue
    }
    activeSides.push(context.sideOf(playerId))
    beneficiaries.add(playerId)
    const conquest = await scheduleConquest(planet, landing, second)
    addTaskResult(landing.task, { outcome: 'CONQUEST_STARTED' })
    await notify(planet, conquest, context, second, { status: 'STARTED' })
  }
  for (const { landing, error } of denied) {
    if (!beneficiaries.has(landing.fleet.playerId)) {
      addTaskResult(landing.task, { outcome: 'MISSION_FAILED', reason: error })
      const message = await createFleetErrorMessage(landing.task, error, second, landing.fleet)
      await message?.save()
    }
  }
}

async function scheduleConquest(
  planet: IPlanetDocument,
  { task, fleet }: ConquestLanding,
  second: number
) {
  const endsAt = second + CONQUEST_DURATION
  const Task = getTaskModel<FinishConquestTaskType>()
  const expiry = new Task(
    createTask({
      type: FINISH_CONQUEST_TASK_TYPE,
      data: { planetId: String(planet._id) },
      parent: task,
      executeTaskAt: endsAt
    })
  )
  await expiry.save()
  const conquest = {
    playerId: fleet.playerId,
    startedAt: second,
    endsAt,
    taskId: String(expiry._id)
  }
  planet.conquests.push(conquest)
  return conquest
}

function removeConquest(planet: IPlanetDocument, { taskId }: IConquest) {
  planet.conquests = planet.conquests.filter((conquest) => conquest.taskId !== taskId)
}

// Tells the conqueror and the current owner. Only the conqueror learns why it failed.
async function notify(
  planet: IPlanetDocument,
  { playerId, endsAt }: IConquest,
  { playersById }: ConquestContext,
  second: number,
  { status, reason }: Pick<ConquestMessageData, 'status' | 'reason'>
) {
  const { galaxy, sector, system, planet: position } = planet.coordinates
  const data: ConquestMessageData = {
    planet: planet.name,
    coordinates: { galaxy, sector, system, planet: position },
    conqueror: playersById.get(playerId)?.user.username ?? '',
    endsAt,
    status
  }
  await createConquestMessage(playerId, { ...data, reason }, second).save()
  if (planet.ownerId && planet.ownerId !== playerId) {
    await createConquestMessage(planet.ownerId, data, second).save()
  }
}
