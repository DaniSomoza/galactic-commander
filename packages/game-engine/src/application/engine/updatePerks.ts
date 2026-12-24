import upgradeBonus from '../../domain/bonus/upgradeBonus'
import getTotalAmountOfUnits from '../../domain/units/getTotalAmountOfUnits'
import PlayerModel from '../../infrastructure/mongodb/models/PlayerModel'
import { IUnitDocument } from '../../infrastructure/mongodb/models/UnitModel'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import { produceForPlayers } from './processResourceProduction'

// Include units in transit when rebuilding a perk after a casualty.
export default async function updatePerks(
  playerId: string,
  units: Set<IUnitDocument>,
  second: number
) {
  await produceForPlayers([playerId], second)
  const player = await PlayerModel.findById(playerId).orFail()
  const garrisons = await playerUnitsRepository.findPlayerUnits(playerId)
  const flights = await fleetRepository.findFleetsByPlayerId(playerId)
  for (const unit of units) {
    const count = getTotalAmountOfUnits([...garrisons, ...flights], unit)
    const perk = player.perks.find((p) => p.type === 'Unit' && p.sourceId === String(unit._id))
    if (perk) {
      if (count) {
        perk.bonus = upgradeBonus(unit.bonus, count)
      } else {
        player.perks = player.perks.filter((p) => p !== perk)
      }
    }
  }
  await player.save()
}
