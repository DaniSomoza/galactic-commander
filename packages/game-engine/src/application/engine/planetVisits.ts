import GameEngineError from '../../domain/errors/GameEngineError'
import {
  FINISH_CONQUEST_TASK_TYPE,
  FINISH_FLEET_TASK_TYPE,
  FinishConquestTaskType,
  FinishFleetTaskType
} from '../../domain/types/ITask'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { ITaskDocument, ITaskTypeDocument } from '../../infrastructure/mongodb/models/TaskModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import { findConquest } from '../tasks/conquest'
import { Arrival, loadArrival } from '../tasks/fleetArrival'
import type { ArrivalPhaseTaskType } from '../tasks/taskRegistry'

type FleetTask = ITaskTypeDocument<FinishFleetTaskType>
export type ConquestTask = ITaskTypeDocument<FinishConquestTaskType>
export type ArrivalPhaseTask = ITaskTypeDocument<ArrivalPhaseTaskType>
export type Completion = { task: ArrivalPhaseTask; error?: GameEngineError }

// Everything that happens on a planet in one second of the arrival phase.
export type PlanetVisit = {
  planetId: string
  // The state before any battle or mission.
  planet: IPlanetDocument
  arrivals: Arrival[]
  expiring: ConquestTask[]
}

const isFleetTask = (task: ITaskDocument | ArrivalPhaseTask): task is FleetTask =>
  task.type === FINISH_FLEET_TASK_TYPE
const isConquestTask = (task: ITaskDocument | ArrivalPhaseTask): task is ConquestTask =>
  task.type === FINISH_CONQUEST_TASK_TYPE
export const isArrivalPhaseTask = (task: ITaskDocument): task is ArrivalPhaseTask =>
  isFleetTask(task) || isConquestTask(task)

// An invalid task is rejected alone. The rest of the batch continues.
export async function loadPlanetVisits(tasks: ArrivalPhaseTask[]) {
  const { arrivals, rejected: rejectedArrivals } = await loadArrivals(tasks.filter(isFleetTask))
  const { expiries, rejected: rejectedExpiries } = await loadExpiries(tasks.filter(isConquestTask))

  const visitsByPlanetId = new Map<string, PlanetVisit>()
  function visit(planet: IPlanetDocument) {
    const planetId = String(planet._id)
    const existing = visitsByPlanetId.get(planetId)
    const visit = existing ?? { planetId, planet, arrivals: [], expiring: [] }
    visitsByPlanetId.set(planetId, visit)
    return visit
  }
  for (const arrival of arrivals) {
    visit(arrival.toPlanet).arrivals.push(arrival)
  }
  for (const { task, planet } of expiries) {
    visit(planet).expiring.push(task)
  }
  return {
    arrivals,
    visits: [...visitsByPlanetId.values()].sort((a, b) => (a.planetId < b.planetId ? -1 : 1)),
    rejected: [...rejectedArrivals, ...rejectedExpiries]
  }
}

async function loadArrivals(tasks: FleetTask[]) {
  const arrivals: Arrival[] = []
  const rejected: Completion[] = []
  if (!tasks.length) {
    return { arrivals, rejected }
  }
  const fleets = await fleetRepository.findArrivingFleets(tasks.map((task) => task.data.fleetId))
  // A retry starts with fresh player data. Same-owner arrivals share the opening state.
  const senders = new Set([...fleets.values()].map((fleet) => fleet.playerId))
  const playersById = await playerRepository.findFlightPlayers([...senders])
  for (const task of tasks) {
    try {
      const fleet = fleets.get(task.data.fleetId.toLowerCase())
      arrivals.push(loadArrival(task, fleet, playersById))
    } catch (error) {
      if (!(error instanceof GameEngineError)) {
        throw error
      }
      rejected.push({ task, error })
    }
  }
  return { arrivals, rejected }
}

// The planet decides whether a countdown is still valid.
async function loadExpiries(tasks: ConquestTask[]) {
  const expiries: { task: ConquestTask; planet: IPlanetDocument }[] = []
  const rejected: Completion[] = []
  if (!tasks.length) {
    return { expiries, rejected }
  }
  const planets = await planetRepository.findPlanetsByIds(tasks.map((task) => task.data.planetId))
  for (const task of tasks) {
    const planet = planets.find(({ _id }) => String(_id) === task.data.planetId.toLowerCase())
    if (planet && findConquest(planet, String(task._id))?.endsAt === task.executeTaskAt) {
      expiries.push({ task, planet })
    } else {
      rejected.push({ task, error: new GameEngineError('INVALID_CONQUEST') })
    }
  }
  return { expiries, rejected }
}
