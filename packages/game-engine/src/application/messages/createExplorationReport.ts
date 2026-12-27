import independentGarrison, {
  INDEPENDENT_GARRISON_RACE
} from '../../domain/units/independentGarrison'
import MessageModel, { IMessageDocument } from '../../infrastructure/mongodb/models/MessageModel'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { FlightPlayer } from '../../infrastructure/mongodb/repositories/playerRepository'
import { IFleetDocument } from '../../infrastructure/mongodb/models/FleetModel'
import {
  EXPLORATION_REPORT_MESSAGE_TYPE,
  ExplorationReportMessageType,
  ExplorationReportPlayerUnits,
  IMessage
} from '../../domain/types/IMessage'
import { IPlanetCoordinates } from '../../domain/types/IPlanet'
import toPlainUnit from '../../infrastructure/mongodb/toPlainUnit'
import computedBonus from '../../domain/bonus/computedBonus'
import calculateResourceProduction from '../../domain/resources/calculateResourceProduction'

type CreateExplorationReportData = {
  player: FlightPlayer
  planet: IPlanetDocument
  planetOwner: FlightPlayer | null
  unitsInThePlanet: {
    player: Pick<FlightPlayer, '_id' | 'user' | 'race'> | null
    units: IFleetDocument['units']
    orbit?: boolean
  }[]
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
    .map((playerUnits, index) => {
      const presentUnits = playerUnits.units.filter(({ amount }) => amount > 0)

      const isVisibleUnit = ({ unit }: (typeof presentUnits)[number]) =>
        canDetectInvisibleUnits || !unit.isInvisible

      return {
        orbit: playerUnits.orbit,
        playerId: playerUnits.player?._id.toString() ?? independentGarrison(index),
        username: playerUnits.player?.user.username ?? independentGarrison(index),
        raceName: playerUnits.player?.race?.name ?? INDEPENDENT_GARRISON_RACE,
        units: presentUnits
          .filter(isVisibleUnit)
          .map(({ unit, amount }) => ({ unit: toPlainUnit(unit), amount })),
        invisibleUnits: presentUnits.filter((planetUnit) => !isVisibleUnit(planetUnit)).length
      }
    })
    .filter((playerUnits) => playerUnits.units.length > 0 || playerUnits.invisibleUnits > 0)

  const explorationReport: IMessage<ExplorationReportMessageType> = {
    playerId: player._id.toString(),
    type: EXPLORATION_REPORT_MESSAGE_TYPE,
    isRead: false,
    createdAt: second,
    data: {
      fleetId,
      fromPlanetCoordinates: copyCoordinates(fromPlanetCoordinates),
      exploredAt: second,
      planet: {
        name: planet.name,
        description: planet.description,
        imgUrl: planet.imgUrl,
        coordinates: copyCoordinates(planet.coordinates),
        resources: Math.floor(resources),
        resourceQuality: planet.resourceQuality,
        isSpecial: planet.isSpecial,
        isPrincipal: planet.isPrincipal,
        isUnderConquer: planet.conquests.length > 0,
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
