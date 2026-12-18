import MessageModel, { IMessageDocument } from '../../models/MessageModel'
import { IPlanetDocument } from '../../models/PlanetModel'
import { IPlayerDocument } from '../../models/PlayerModel'
import { IPlayerUnitsDocument } from '../../models/PlayerUnitsModel'
import {
  EXPLORATION_REPORT_MESSAGE_TYPE,
  ExplorationReportMessageType,
  ExplorationReportPlayerUnits,
  IMessage
} from '../../types/IMessage'
import { IPlanetCoordinates } from '../../types/IPlanet'
import toPlainUnit from '../../helpers/toPlainUnit'
import computedBonus from '../bonus/computedBonus'
import calculateResourceProduction from '../resources/calculateResourceProduction'

type CreateExplorationReportData = {
  player: IPlayerDocument
  planet: IPlanetDocument
  planetOwner: IPlayerDocument | null
  unitsInThePlanet: IPlayerUnitsDocument[]
  fleetId: string
  fromPlanetCoordinates: IPlanetCoordinates
  second: number
}

// creates (but not saves) an exploration report message for the player that explored the planet
function createExplorationReport({
  player,
  planet,
  planetOwner,
  unitsInThePlanet,
  fleetId,
  fromPlanetCoordinates,
  second
}: CreateExplorationReportData): IMessageDocument<ExplorationReportMessageType> {
  // planet resources at the moment of the exploration
  const resources = planetOwner
    ? calculateResourceProduction(
        second,
        planet.resources,
        planet.lastResourceProductionTime,
        planet.resourceQuality,
        computedBonus(planetOwner.perks, 'RESOURCE_PRODUCTION_BONUS')
      )
    : planet.resources

  // invisible units are fully revealed only if the player has the detection bonus,
  // otherwise the report only shows that unknown units are present (no name, type or amount)
  const canDetectInvisibleUnits = computedBonus(player.perks, 'STEALTH_FLEETS_DETECTION_BONUS')

  const units: ExplorationReportPlayerUnits[] = unitsInThePlanet
    .map((playerUnits) => {
      const presentUnits = playerUnits.units.filter(({ amount }) => amount > 0)

      const isVisibleUnit = ({ unit }: (typeof presentUnits)[number]) =>
        canDetectInvisibleUnits || !unit.isInvisible

      return {
        playerId: playerUnits.player._id.toString(),
        username: playerUnits.player.user.username,
        raceName: playerUnits.player.race?.name || '',
        units: presentUnits
          .filter(isVisibleUnit)
          .map(({ unit, amount }) => ({ unit: toPlainUnit(unit), amount })),
        invisibleUnits: presentUnits.filter((planetUnit) => !isVisibleUnit(planetUnit)).length
      }
    })
    .filter((playerUnits) => playerUnits.units.length > 0 || playerUnits.invisibleUnits > 0)

  const explorationReport: IMessage<ExplorationReportMessageType> = {
    playerId: player._id.toString(),
    universeId: player.universeId,
    type: EXPLORATION_REPORT_MESSAGE_TYPE,
    isRead: false,
    createdAt: second,
    data: {
      fleetId,
      fromPlanetCoordinates: copyCoordinates(fromPlanetCoordinates),
      exploredAt: second,
      planet: {
        name: planet.name,
        imgUrl: planet.imgUrl,
        coordinates: copyCoordinates(planet.coordinates),
        resources: Math.floor(resources),
        resourceQuality: planet.resourceQuality,
        isSpecial: planet.isSpecial,
        isPrincipal: planet.isPrincipal,
        isUnderConquer: planet.isUnderConquer,
        specials: [...planet.specials],
        owner: planetOwner
          ? {
              playerId: planetOwner._id.toString(),
              username: planetOwner.user.username,
              raceName: planetOwner.race?.name || ''
            }
          : null
      },
      units
    }
  }

  return new MessageModel(explorationReport) as IMessageDocument<ExplorationReportMessageType>
}

export default createExplorationReport

function copyCoordinates({ galaxy, sector, system, planet }: IPlanetCoordinates) {
  return { galaxy, sector, system, planet }
}
