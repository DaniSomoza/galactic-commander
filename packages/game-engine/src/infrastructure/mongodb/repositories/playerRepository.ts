import PlayerModel from '../models/PlayerModel'

async function findPlayerByUsername(username: string) {
  return findPlayer({ 'user.username': username })
}

async function findPlayerById(playerId: string) {
  return findPlayer({ _id: playerId })
}

async function findForBuild(playerId: string) {
  return PlayerModel.findById(playerId)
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
    .populate({
      path: 'race',
      ordered: true,
      populate: {
        path: 'units',
        model: 'Unit',
        populate: { path: 'requirements.researches.research', model: 'Research' }
      }
    })
    .populate({ path: 'researches.researched.research', model: 'Research', ordered: true })
    .exec()
}

async function existsByUsername(username: string) {
  return PlayerModel.exists({ 'user.username': username })
}

async function findForProduction(playerId: string) {
  return PlayerModel.findOne({ _id: playerId })
    .select('perks planets.colonies')
    .populate({
      path: 'planets.colonies',
      model: 'Planet',
      select: 'resources lastResourceProductionTime resourceQuality',
      match: { ownerId: playerId }
    })
    .exec()
}

async function findForResearch(playerId: string) {
  return PlayerModel.findById(playerId)
    .select('race planets.principal researches perks')
    .populate({
      path: 'planets.principal',
      model: 'Planet',
      select: 'resources ownerId',
      ordered: true
    })
    .populate({ path: 'race', populate: { path: 'researches', model: 'Research' }, ordered: true })
    .populate({ path: 'researches.researched.research', model: 'Research', ordered: true })
    .populate({ path: 'researches.activeResearch.research', model: 'Research', ordered: true })
    .exec()
}

async function findForFlight(playerId: string) {
  return PlayerModel.findById(playerId)
    .select('perks  user.username race planets.colonies')
    .populate({ path: 'race', select: 'name maxPlanetsAllowed' })
    .lean()
    .exec()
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
  findForResearch,
  findPlayerByUsername,
  findPlayerById,
  findUsernames
}

export default playerRepository
