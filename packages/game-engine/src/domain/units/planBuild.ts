import completionTime from '../tasks/completionTime'
import checkUnitRequirements from './checkUnitRequirements'
import isHeroAlreadyBuild from './isHeroAlreadyBuild'
import isValidUnitAmount from './isValidUnitAmount'
import computedBonus from '../bonus/computedBonus'
import { UnitTypes } from '../types/IUnit'
import { IBonus } from '../types/IBonus'
import { IPlanet } from '../types/IPlanet'
import GameEngineError from '../errors/GameEngineError'
import { IPlayer } from '../types/IPlayer'
import { IPlayerUnits } from '../types/IPlayerUnits'
import { IFleet } from '../types/IFleet'
import { IUnit } from '../types/IUnit'

export default function planBuild(
  player: IPlayer,
  planet: IPlanet,
  unit: IUnit,
  amount: number,
  playerUnits: IPlayerUnits[],
  playerFleets: IFleet[],
  second: number
) {
  if (unit.type === 'TROOP' && !!planet.unitBuild.troops.activeBuild) {
    throw new GameEngineError('ALREADY_BUILDING_TROOPS')
  }

  if (unit.type === 'SPACESHIP' && !!planet.unitBuild.spaceships.activeBuild) {
    throw new GameEngineError('ALREADY_BUILDING_SPACESHIPS')
  }

  if (unit.type === 'DEFENSE' && !!planet.unitBuild.defenses.activeBuild) {
    throw new GameEngineError('ALREADY_BUILDING_DEFENSES')
  }

  const { isUnitAvailable, requirements } = checkUnitRequirements(unit, player)
  const isValidAmount = isValidUnitAmount(unit, amount, player, playerUnits, playerFleets)
  const isHeroUnitAlreadyBuild = isHeroAlreadyBuild(
    unit,
    playerUnits,
    playerFleets,
    player.planets.colonies
  )

  const resourceCost = unit.resourceCost * amount
  const unitEnergyCost = unit.energyCost || 0
  const energy = unitEnergyCost * amount

  const hasEnoughResources = planet.resources >= resourceCost

  // if the units can not be built, the next units of the build queue are scheduled by the error
  // handler (processStartBuildUnitsTaskError)
  if (!isUnitAvailable) {
    throw new GameEngineError('UNIT_NOT_AVAILABLE', requirements)
  }

  if (!isValidAmount) {
    throw new GameEngineError('INVALID_UNIT_AMOUNT')
  }

  if (isHeroUnitAlreadyBuild) {
    throw new GameEngineError('HERO_ALREADY_BUILD')
  }

  if (!hasEnoughResources) {
    throw new GameEngineError('NO_RESOURCES_AVAILABLE', {
      resourceCost,
      planetResources: planet.resources
    })
  }

  const buildBonusByType: Record<UnitTypes, keyof IBonus> = {
    TROOP: 'TROOPS_TRAINING_BONUS',
    SPACESHIP: 'FLEET_BUILDING_BONUS',
    DEFENSE: 'DEFENSES_BUILDING_BONUS'
  }

  const buildUnitsBonus = computedBonus(player.perks, buildBonusByType[unit.type])
  const duration = amount * unit.buildBaseTime * (100 / buildUnitsBonus)

  const executeTaskAt = completionTime(second, duration, 'INVALID_BUILD_DURATION')

  return { energy, resourceCost, duration, executeTaskAt }
}
