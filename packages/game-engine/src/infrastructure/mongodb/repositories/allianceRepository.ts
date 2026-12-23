import Alliance from '../models/AllianceModel'
import Player from '../models/PlayerModel'
import Point from '../models/PointModel'

export async function findAlliance(playerId: string, universeId: string) {
  const alliance = await Alliance.findOne({ universeId, members: playerId }).lean()
  if (!alliance) {
    return null
  }
  const players = await Player.find({ universeId, _id: { $in: alliance.members } })
    .select('user.username')
    .lean()
  const totals = await Point.aggregate<{ _id: string; total: number }>([
    { $match: { playerId: { $in: alliance.members } } },
    { $group: { _id: '$playerId', total: { $sum: '$points' } } }
  ])
  const scores = new Map(totals.map((row) => [row._id, row.total]))
  return {
    alliance,
    members: players
      .map((p) => ({
        username: p.user.username,
        founder: alliance.founder === String(p._id),
        points: scores.get(String(p._id)) ?? 0
      }))
      .sort((a, b) => b.points - a.points || a.username.localeCompare(b.username))
  }
}

// Alliance name of each given player that belongs to one.
export async function findAllianceNames(universeId: string, playerIds: string[]) {
  const alliances = await Alliance.find({ universeId, members: { $in: playerIds } })
    .select('name members')
    .lean()
  const names = new Map<string, string>()
  for (const alliance of alliances) {
    for (const memberId of alliance.members) {
      names.set(memberId, alliance.name)
    }
  }
  return names
}
