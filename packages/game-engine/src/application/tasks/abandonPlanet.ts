import type { TaskHandler } from './taskRegistry'
import releasePlanet from './releasePlanet'
import settleHeroDepartures from './settleHeroDepartures'
import updatePerks from '../engine/updatePerks'
import { ABANDON_PLANET_TASK_TYPE } from '../../domain/types/ITask'
import GameEngineError from '../../domain/errors/GameEngineError'
import hasBonus from '../../domain/shared/hasBonus'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import planetRepository from '../../infrastructure/mongodb/repositories/planetRepository'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'

// The colony becomes neutral. Its ships go to orbit, its troops stay on the surface and its
// defenses are destroyed. The conquests of the planet continue.
const abandonPlanet: TaskHandler<typeof ABANDON_PLANET_TASK_TYPE> = async (task, second) => {
  const { playerId, planetId } = task.data
  const player = await playerRepository.findForFlight(playerId)
  const planet = await planetRepository.findPlanetById(planetId)

  if (!player) {
    throw new GameEngineError('INVALID_PLAYER')
  }
  if (planet?.ownerId !== playerId) {
    throw new GameEngineError('INVALID_PLANET_OWNER')
  }
  if (planet.isPrincipal) {
    throw new GameEngineError('PRINCIPAL_PLANET_ABANDONED')
  }

  const heroDepartures = await releasePlanet(planet, player, second)
  planet.colonizedAt = 0
  await planet.save()
  await destroyDefenses(planet, playerId, second)
  await settleHeroDepartures(heroDepartures, second)
  return []
}

async function destroyDefenses(planet: IPlanetDocument, playerId: string, second: number) {
  const surface = await playerUnitsRepository.findPlayerUnitsInThePlanet(
    playerId,
    String(planet._id)
  )
  const defenses = surface?.units.filter(({ unit }) => unit.type === 'DEFENSE')
  if (!surface || !defenses?.length) {
    return
  }
  surface.units = surface.units.filter((entry) => !defenses.includes(entry))
  await surface.save()

  const lostBonusUnits = defenses.map(({ unit }) => unit).filter(({ bonus }) => hasBonus(bonus))
  if (lostBonusUnits.length) {
    await updatePerks(playerId, new Set(lostBonusUnits), second)
  }
}

export default abandonPlanet
