import { isObjectIdOrHexString } from 'mongoose'
import { AsyncLocalStorage } from 'node:async_hooks'
import { IRaceDocument } from '../models/RaceModel'
import raceRepository from './raceRepository'
import PlayerModel, { IPlayerDocument } from '../models/PlayerModel'

async function findPlayerByUsername(username: string) {
  return findPlayer({ 'user.username': username })
}

async function findPlayerById(playerId: string) {
  return findPlayer({ _id: playerId })
}

// Only catalogue data is shared. Load outside transactions so documents never
// carry a previous handler's session. Each batch gets a fresh snapshot.
const catalog = new AsyncLocalStorage<Map<string, IRaceDocument>>()

export async function withRaceCatalog(work: () => Promise<void>) {
  const races = await raceRepository.findRaces()
  return catalog.run(new Map(races.map((race) => [String(race._id), race])), work)
}

function attachRace(player: IPlayerDocument | null) {
  if (!player) {
    return null
  }
  const race = catalog.getStore()?.get(String(player.race))
  if (!race) {
    throw new Error('Missing race in game catalogue')
  }
  player.race = race
  return player
}

async function findForBuild(playerId: string) {
  const query = PlayerModel.findById(playerId)
    .select('race planets.colonies perks researches.researched')
    .populate({
      path: 'planets.colonies',
      model: 'Planet',
      ordered: true,
      populate: {
        path: 'units',
        model: 'Unit',
        populate: { path: 'requirements.researches.research', model: 'Research' }
      }
    })
    .populate({ path: 'researches.researched.research', model: 'Research', ordered: true })
  return attachRace(await query.exec())
}

async function existsByUsername(username: string) {
  return PlayerModel.exists({ 'user.username': username })
}

async function findForProduction(playerIds: string[], second: number) {
  return PlayerModel.find({ _id: { $in: playerIds } })
    .select('perks planets.colonies')
    .populate({
      path: 'planets.colonies',
      model: 'Planet',
      select: 'ownerId resources lastResourceProductionTime resourceQuality',
      match: { lastResourceProductionTime: { $lt: second } }
    })
    .lean()
    .exec()
}

async function findForResearch(playerId: string) {
  const query = PlayerModel.findById(playerId)
    .select('race planets.principal researches perks')
    .populate({
      path: 'planets.principal',
      model: 'Planet',
      select: 'resources ownerId',
      ordered: true
    })
    .populate({ path: 'researches.researched.research', model: 'Research', ordered: true })
    .populate({ path: 'researches.activeResearch.research', model: 'Research', ordered: true })
  return attachRace(await query.exec())
}

async function findForFlight(playerId: string) {
  const players = await findFlightPlayers([playerId])
  return players.get(playerId) ?? null
}

async function findFlightPlayers(playerIds: string[]) {
  // A malformed owner must not abort the query for every other flight.
  const ids = playerIds.filter(isObjectIdOrHexString)
  const players = ids.length
    ? await PlayerModel.find({ _id: { $in: ids } })
        .select('perks user.username race planets.colonies')
        .populate({ path: 'race', select: 'name maxPlanetsAllowed' })
        .lean()
        .exec()
    : []
  return new Map(players.map((player) => [String(player._id), player]))
}

// Username of each given player in the game.
async function findUsernames(playerIds: string[]) {
  const players = await PlayerModel.find({ _id: { $in: playerIds } })
    .select('user.username')
    .lean()
  return new Map(players.map((player) => [String(player._id), player.user.username]))
}

async function findPlayer(filter: { _id: string } | { 'user.username': string }) {
  return PlayerModel.findOne(filter)
    .populate({
      ordered: true,
      path: 'planets',
      populate: [
        {
          path: 'principal',
          model: 'Planet'
        },
        {
          path: 'colonies',
          model: 'Planet',
          populate: {
            path: 'units',
            model: 'Unit'
          }
        }
      ]
    })
    .populate({
      ordered: true,
      path: 'race',
      populate: [
        {
          path: 'researches',
          model: 'Research'
        },
        {
          path: 'units',
          model: 'Unit',
          populate: {
            path: 'requirements.researches.research',
            model: 'Research'
          }
        }
      ]
    })
    .populate({
      ordered: true,
      path: 'researches.researched',
      populate: {
        path: 'research',
        model: 'Research'
      }
    })
    .populate({
      ordered: true,
      path: 'researches.activeResearch',
      populate: {
        path: 'research',
        model: 'Research'
      }
    })
    .exec()
}

export type FlightPlayer = NonNullable<Awaited<ReturnType<typeof findForFlight>>>
const playerRepository = {
  existsByUsername,
  findForBuild,
  findForProduction,
  findForFlight,
  findFlightPlayers,
  findForResearch,
  findPlayerByUsername,
  findPlayerById,
  findUsernames
}

export default playerRepository
