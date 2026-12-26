import fitFleet from '../../domain/fleets/fitFleet'
import hasBonus from '../../domain/shared/hasBonus'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import taskRepository from '../../infrastructure/mongodb/repositories/taskRepository'
import updatePerks from '../engine/updatePerks'
import { applyFleetFit } from './fleetStation'

// A hero ship has disappeared in the middle of these flights. The fighters continue alone, and the
// troops and resources that no longer fit are lost, with the bonuses of those troops. The others
// arrive when they were expected.
export async function refitFlights(fleetIds: string[], second: number) {
  for (const fleetId of fleetIds) {
    const fleet = (await fleetRepository.findFleetById(fleetId))!
    const player = await playerRepository.findForFlight(fleet.playerId)
    const { units, resources, excess } = fitFleet(
      fleet,
      fleet.units,
      fleet.resources,
      player?.perks ?? []
    )
    fleet.units = units
    fleet.resources = resources
    if (fleet.deposit !== undefined) {
      fleet.deposit = Math.min(fleet.deposit, resources)
    }
    if (!units.length) {
      fleet.isFinished = true
      await taskRepository.cancelPendingTask(fleet.taskId!, second)
    }
    await fleet.save()

    const lostBonusUnits = excess.map(({ unit }) => unit).filter(({ bonus }) => hasBonus(bonus))
    if (lostBonusUnits.length) {
      await updatePerks(fleet.playerId, new Set(lostBonusUnits), second)
    }
  }
}

// In orbit, what no longer fits goes down to the planet, as after a battle.
export async function refitOrbits(fleetIds: string[], second: number) {
  for (const fleetId of fleetIds) {
    const fleet = (await fleetRepository.findFleetById(fleetId))!
    if (fleet.isFinished) {
      continue
    }
    const planet = (await planetRepository.findPlanetById(String(fleet.toPlanet._id)))!
    const player = await playerRepository.findForFlight(fleet.playerId)
    await applyFleetFit(fleet, planet, { player, second, mode: 'orbit' })
    await fleet.save()
    await planet.save()
  }
}
