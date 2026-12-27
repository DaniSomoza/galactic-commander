import { bonusTypes } from '../bonus/computedBonus'
import type { BattleReport, PublicBattleReport } from './resolveBattle'
import type { IBonus } from '../types/IBonus'

function cleanBonus(bonus: IBonus): IBonus {
  return Object.fromEntries(
    Object.entries(bonus).filter(
      ([key, value]) =>
        Object.prototype.hasOwnProperty.call(bonusTypes, key) &&
        (typeof value === 'number' || typeof value === 'boolean')
    )
  )
}

export default function cleanBattleReportFields({
  planet,
  coordinates,
  second,
  observers,
  claims,
  result
}: BattleReport): PublicBattleReport {
  const { winner, reason, players, stacks, rounds, awards, captures } = result
  return {
    planet,
    second,
    coordinates: coordinates && {
      galaxy: coordinates.galaxy,
      sector: coordinates.sector,
      system: coordinates.system,
      planet: coordinates.planet
    },
    observers: observers.map(({ player, probe }) => ({ player, probe })),
    claims,
    result: {
      winner,
      reason,
      players: players.map(({ player, side, bonuses }) => ({
        player,
        side,
        bonuses: bonuses.map(cleanBonus)
      })),
      stacks: stacks.map(
        ({ player, side, unit, initial, alive, kills, points, surface, orbit }) => {
          const {
            name,
            role,
            attack,
            health,
            shield,
            cost,
            airborne,
            organic,
            piercing,
            invisible,
            capturable,
            captured,
            shieldRecovery,
            recovery,
            regeneration
          } = unit
          return {
            player,
            side,
            surface,
            orbit,
            initial,
            alive,
            kills,
            points,
            unit: {
              name,
              role,
              attack,
              health,
              shield,
              cost,
              airborne,
              organic,
              piercing,
              invisible,
              capturable,
              captured,
              shieldRecovery,
              recovery,
              regeneration
            }
          }
        }
      ),
      rounds: rounds.map(
        ({ turn, impacts, damage, absorbed, recovered, lost, casualties, regeneration }) => ({
          turn,
          volleys: [],
          regeneration: regeneration.map(({ group, shield, health, revived }) => ({
            group,
            shield,
            health,
            revived
          })),
          impacts,
          damage,
          absorbed,
          recovered,
          lost,
          casualties: Object.fromEntries(
            Object.entries(casualties ?? {}).filter(
              ([index, count]) =>
                /^\d+$/.test(index) && Number(index) < stacks.length && typeof count === 'number'
            )
          )
        })
      ),
      awards: awards.map(({ player, unit, quantity, points }) => ({
        player,
        unit,
        quantity,
        points
      })),
      captures: captures.map(({ player, unit, amount }) => ({ player, unit, amount }))
    }
  }
}
