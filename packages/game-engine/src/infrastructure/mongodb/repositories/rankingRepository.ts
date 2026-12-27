import { IPoint } from '../../../domain/types/IPoint'
import { RankingPlayer } from '../../../domain/types/IRanking'
import Player from '../models/PlayerModel'
import Point from '../models/PointModel'
import { findAllianceNames } from './allianceRepository'

type Score = {
  total: number
  researches: number
  units: number
  battles: number
  // when the player reached the total
  reachedAt: number
}

const NO_SCORE: Score = { total: 0, researches: 0, units: 0, battles: 0, reachedAt: 0 }

const sumPoints = (type: IPoint['type']) => ({
  $sum: { $cond: [{ $eq: ['$type', type] }, '$points', 0] }
})

// Every player, from first to last. In a tie, the player who reached the score first goes first.
async function getRanking(): Promise<RankingPlayer[]> {
  const scores = await Point.aggregate<Score & { _id: string }>([
    {
      $group: {
        _id: '$playerId',
        total: { $sum: '$points' },
        researches: sumPoints('Research'),
        units: sumPoints('Unit'),
        battles: sumPoints('Battle'),
        reachedAt: { $max: '$second' }
      }
    }
  ])
  const scoreByPlayer = new Map(scores.map((score) => [score._id, score]))
  const players = await Player.find()
    .select('user.username race')
    .populate<{ race: { name: string } }>('race', 'name')
    .lean()
  const allianceNames = await findAllianceNames(players.map(({ _id }) => String(_id)))

  return players
    .map(({ _id, user, race }) => ({
      username: user.username,
      raceName: race.name,
      allianceName: allianceNames.get(String(_id)),
      score: scoreByPlayer.get(String(_id)) ?? NO_SCORE
    }))
    .sort(
      (a, b) =>
        b.score.total - a.score.total ||
        a.score.reachedAt - b.score.reachedAt ||
        a.username.localeCompare(b.username)
    )
    .map(({ score: { total, researches, units, battles }, ...player }) => ({
      ...player,
      points: { total, researches, units, battles }
    }))
}

const rankingRepository = {
  getRanking
}

export default rankingRepository
