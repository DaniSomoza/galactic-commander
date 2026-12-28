import surfaceControl from '../../domain/combat/surfaceControl'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import getAmountOfTroops from '../../domain/fleets/getAmountOfTroops'
import { findAllianceNames } from '../../infrastructure/mongodb/repositories/allianceRepository'
import { combatUnit, Force } from '../../domain/combat/combat'
import { IPlanetDocument } from '../../infrastructure/mongodb/models/PlanetModel'
import { IUnitDocument } from '../../infrastructure/mongodb/models/UnitModel'
import isCapturedShip from '../../domain/units/isCapturedShip'
import independentGarrison from '../../domain/units/independentGarrison'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import type { Arrival } from '../tasks/fleetArrival'
import type { BattleReport } from '../../domain/combat/resolveBattle'

export const observing = ({ fleet }: Arrival) =>
  !fleet.isReturning && fleet.fleetType === 'EXPLORE_FLEET_TYPE'

type Participant = {
  source: string
  player: Pick<Arrival['player'], 'user' | '_id' | 'perks' | 'race'> | null
  units: Arrival['fleet']['units']
  surface: boolean
  npcIndex: number
  presence?: { id: string; stationedAt?: number }
}

// All battles observe the same opening state. Settlement still reloads changed planets.
export async function loadBattleForces(planetIds: string[], incomingOwners: string[]) {
  const fleets = await fleetRepository.findOrbit(planetIds)
  const garrisons = await playerUnitsRepository.findUnitsInThePlanet(planetIds)
  const orbitPlayers = await playerRepository.findFlightPlayers(
    fleets.map((fleet) => fleet.playerId)
  )
  const participants = new Set([...incomingOwners, ...orbitPlayers.keys()])
  for (const { player } of garrisons) {
    if (player) {
      participants.add(String(player._id))
    }
  }
  const alliances = await findAllianceNames([...participants])
  const sideByPlayerId = new Map<string, string>()
  for (const [member, name] of alliances) {
    sideByPlayerId.set(member, '[' + name + ']')
  }
  const byPlanet = new Map<string, BattleForces>(
    planetIds.map((id) => [
      id,
      {
        orbit: [],
        stationed: [],
        orbitPlayers,
        sideByPlayerId
      }
    ])
  )
  for (const fleet of fleets) {
    byPlanet.get(String(fleet.toPlanet._id))!.orbit.push(fleet)
  }
  for (const garrison of garrisons) {
    byPlanet.get(String(garrison.planet._id))!.stationed.push(garrison)
  }
  return byPlanet
}

export type BattleForces = {
  orbit: Arrival['fleet'][]
  stationed: Awaited<ReturnType<typeof playerUnitsRepository.findUnitsInThePlanet>>
  orbitPlayers: Map<string, Arrival['player']>
  sideByPlayerId: Map<string, string>
}

export default function prepareForces(
  arrivals: Arrival[],
  planet: IPlanetDocument,
  second: number,
  { orbit, stationed, orbitPlayers, sideByPlayerId }: BattleForces
) {
  const owner = planet.ownerId
  const inbound: Arrival[] = []
  const forces: Force[] = []
  const playerIdByName = new Map<string, string>()
  const catalog = new Map<string, IUnitDocument>()
  const observers: BattleReport['observers'] = []
  const previousOccupants: { id: string; stationedAt: number; force: Force; troops: number }[] = []

  function join({ source, player, units, surface, npcIndex, presence }: Participant) {
    const combatants: Force['units'] = []
    for (const { unit, amount } of units) {
      if (amount <= 0) {
        continue
      }
      catalog.set(unit.name, unit)
      const captured = isCapturedShip(unit, player?.race?.name)
      combatants.push({ unit: { ...combatUnit(unit), captured }, amount })
    }
    if (!combatants.length) {
      return
    }

    const name = player?.user.username ?? independentGarrison(npcIndex)
    if (player) {
      playerIdByName.set(name, String(player._id))
    }
    // Start unaffiliated. Assign alliance sides once we know all participants.
    const force: Force = {
      source,
      surface,
      player: name,
      side: name,
      landing: true,
      bonuses: player?.perks.map((perk) => perk.bonus ?? {}) ?? [],
      units: combatants
    }
    forces.push(force)
    // Undated forces fight, but cannot claim prior presence on a neutral planet.
    const since = presence?.stationedAt
    if (presence && since != null && since < second) {
      previousOccupants.push({
        id: presence.id,
        stationedAt: since,
        force,
        troops: getAmountOfTroops(units)
      })
    }
  }

  for (const [index, garrison] of stationed.entries()) {
    join({
      source: 'surface-' + index,
      player: garrison.player,
      units: garrison.units,
      surface: true,
      npcIndex: index,
      presence: { id: String(garrison._id), stationedAt: garrison.stationedAt }
    })
  }

  const fleets: { fleet: Arrival['fleet']; player: Arrival['player'] | null; source: string }[] = []
  for (const [index, fleet] of orbit.entries()) {
    const player = orbitPlayers.get(fleet.playerId) ?? null
    const source = 'orbit-' + index
    fleets.push({ fleet, player, source })
    // Match exploration's NPC numbering across surface and orbit.
    join({
      source,
      player,
      units: fleet.units,
      surface: false,
      npcIndex: stationed.length + index,
      presence: { id: String(fleet._id), stationedAt: fleet.stationedAt }
    })
  }

  for (const [index, arrival] of arrivals.entries()) {
    const { player, fleet, fromPlanet } = arrival
    if (observing(arrival)) {
      const name = player.user.username
      playerIdByName.set(name, fleet.playerId)
      observers.push({ player: name, probe: fleet.units[0].unit.name })
      continue
    }

    inbound.push(arrival)
    const source = 'arrival-' + index
    fleets.push({ fleet, player, source })
    // Only same-planet orders can retain an earlier presence.
    const local = fromPlanet._id.equals(arrival.toPlanet._id)
    join({
      source,
      player,
      units: fleet.units,
      npcIndex: index,
      surface: local && owner === fleet.playerId,
      presence: local ? { id: String(fleet._id), stationedAt: fleet.stationedAt } : undefined
    })
  }

  // An absent owner still controls the surface through any participating allies.
  // Reserve null for neutral planets, where seniority decides control.
  let ownerSide = owner ? sideByPlayerId.get(owner) : null
  for (const force of forces) {
    const playerId = playerIdByName.get(force.player)
    if (!playerId) {
      continue
    }
    force.side = sideByPlayerId.get(playerId) ?? force.player
    if (playerId === owner) {
      ownerSide = force.side
    }
  }

  const presence = previousOccupants.map(({ id, stationedAt, force, troops }) => ({
    id,
    stationedAt,
    side: force.side,
    troops
  }))
  const controller = surfaceControl(ownerSide, presence)
  for (const force of forces) {
    force.landing = force.side !== controller
  }

  return {
    fleets,
    inbound,
    stationed,
    forces,
    playerIdByName,
    catalog,
    observers,
    sideByPlayerId,
    ownerSide
  }
}
