import type { BattleResult, PublicBattleResult } from './resolveBattle'

type Outcome = Pick<BattleResult, 'players' | 'stacks' | 'awards' | 'winner'>

// The only side that still has something in orbit. It can be a draw: enemy troops and ground
// defenses can resist on the surface.
function getOrbitWinner(stacks: BattleResult['stacks']) {
  const sides = new Set(
    stacks
      .filter(({ alive, unit }) => alive && unit.role !== 'troop' && unit.role !== 'ground')
      .map(({ side }) => side)
  )
  return sides.size === 1 ? [...sides][0] : null
}

// Each player of the side that wins the battle or the orbit captures a percentage of the ships
// that the same player destroyed, rounded down for each kind of ship.
export default function captureShips({
  players,
  stacks,
  awards,
  winner
}: Outcome): PublicBattleResult['captures'] {
  const winners = [winner, getOrbitWinner(stacks)]
  const capturable = new Set(
    stacks.filter(({ unit }) => unit.capturable).map(({ unit }) => unit.name)
  )
  return awards.flatMap(({ player, unit, quantity }) => {
    const { side, bonuses } = players.find((participant) => participant.player === player)!
    if (!winners.includes(side) || !capturable.has(unit)) {
      return []
    }
    const bonus = bonuses.reduce((sum, { FLEET_CAPTURE_BONUS = 0 }) => sum + FLEET_CAPTURE_BONUS, 0)
    const amount = Math.floor((quantity * Math.min(100, bonus)) / 100)
    return amount > 0 ? [{ player, unit, amount }] : []
  })
}
