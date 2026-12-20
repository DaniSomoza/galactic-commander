import computedBonus from '../bonus/computedBonus'
import { IBonus } from '../types/IBonus'

export default function getPlanetLimit(player: {
  race: { maxPlanetsAllowed: number }
  perks: { bonus: IBonus }[]
}) {
  return player.race.maxPlanetsAllowed + computedBonus(player.perks, 'EXTRA_PLANETS_BONUS')
}
