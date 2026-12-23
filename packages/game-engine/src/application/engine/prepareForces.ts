import surfaceControl from '../../domain/combat/surfaceControl'
import playerRepository from '../../infrastructure/mongodb/repositories/playerRepository'
import getAmountOfTroops from '../../domain/fleets/getAmountOfTroops'
import Alliance from '../../infrastructure/mongodb/models/AllianceModel'
import { combatUnit, Force } from '../../domain/combat/combat'
import GameEngineError from '../../domain/errors/GameEngineError'
import { IUnitDocument } from '../../infrastructure/mongodb/models/UnitModel'
import independentGarrison from '../../domain/units/independentGarrison'
import playerUnitsRepository from '../../infrastructure/mongodb/repositories/playerUnitsRepository'
import fleetRepository from '../../infrastructure/mongodb/repositories/fleetRepository'
import type { Arrival } from '../tasks/processFinishFleetTask'
import type { BattleReport } from '../../domain/combat/resolveBattle'

export const observing = ({ fleet }: Arrival) =>
  !fleet.isReturning && fleet.fleetType === 'EXPLORE_FLEET_TYPE'

type Participant = {
  source: string
  player: Pick<Arrival['player'], 'user' | '_id' | 'perks'> | null
  units: Arrival['fleet']['units']
  surface: boolean
  npcIndex: number
  presence?: { id: string; stationedAt: number }
}

export default async function prepareForces(
  arrivals: Arrival[],
  { task, toPlanet }: Arrival,
  second: number
) {
  const id = String(toPlanet._id)
  const owner = toPlanet.ownerId
  const orbit = await fleetRepository.findOrbit(id)
  const inbound: Arrival[] = []
  const stationed = await playerUnitsRepository.findUnitsInThePlanet(id)
  const forces: Force[] = []
  const players = new Map<string, string>()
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
      combatants.push({ unit: combatUnit(unit), amount })
    }
    if (!combatants.length) {
      return
    }

    const name = player?.user.username ?? independentGarrison(npcIndex)
    if (player) {
      players.set(name, String(player._id))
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
    if (presence && presence.stationedAt < second) {
      previousOccupants.push({ ...presence, force, troops: getAmountOfTroops(units) })
    }
  }

  for (const [index, garrison] of stationed.entries()) {
    join({
      source: 'surface-' + index,
      player: garrison.player,
      units: garrison.units,
      surface: true,
      npcIndex: index,
      presence: { id: String(garrison._id), stationedAt: garrison.stationedAt ?? 0 }
    })
  }

  const fleets: { fleet: Arrival['fleet']; player: Arrival['player'] | null; source: string }[] = []
  for (const [index, fleet] of orbit.entries()) {
    const player = await playerRepository.findForFlight(fleet.playerId)
    if (player && player.universeId !== task.universeId) {
      throw new GameEngineError('INVALID_PLAYER')
    }
    const source = 'orbit-' + index
    fleets.push({ fleet, player, source })
    // Match exploration's NPC numbering across surface and orbit.
    join({
      source,
      player,
      units: fleet.units,
      surface: false,
      npcIndex: stationed.length + index,
      presence: { id: String(fleet._id), stationedAt: fleet.stationedAt ?? 0 }
    })
  }

  for (const [index, arrival] of arrivals.entries()) {
    const { player, fleet, fromPlanet } = arrival
    if (observing(arrival)) {
      const name = player.user.username
      players.set(name, fleet.playerId)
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
      presence: local
        ? { id: String(fleet._id), stationedAt: fleet.stationedAt ?? second }
        : undefined
    })
  }

  const alliances = await Alliance.find({
    universeId: task.universeId,
    members: { $in: [...players.values()] }
  }).select('name members')
  const sides = new Map<string, string>()
  for (const alliance of alliances) {
    for (const memberId of alliance.members) {
      sides.set(memberId, '[' + alliance.name + ']')
    }
  }
  // An absent owner still controls the surface through any participating allies.
  // Reserve null for neutral planets, where seniority decides control.
  let ownerSide = owner ? sides.get(owner) : null
  for (const force of forces) {
    const playerId = players.get(force.player)
    if (!playerId) {
      continue
    }
    force.side = sides.get(playerId) ?? force.player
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

  return { fleets, inbound, stationed, forces, players, catalog, observers, sides, ownerSide }
}
