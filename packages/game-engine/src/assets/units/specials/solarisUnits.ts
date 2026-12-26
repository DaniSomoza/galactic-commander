import { IUnit } from '../../../domain/types/IUnit'

// Living Ocean (Ground Defense)
const livingOcean: IUnit = {
  name: 'DEFENSE_LIVING_OCEAN_NAME',
  description: 'DEFENSE_LIVING_OCEAN_DESCRIPTION',

  type: 'DEFENSE',
  subtype: 'GROUND_DEFENSE',

  resourceCost: 2_500,
  energyCost: 0,
  buildBaseTime: 900_000,

  stats: {
    attack: 500,
    shield: 0,
    health: 2_600,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: false,
  isInvisible: false,
  isOrganic: true,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {}
}

const solarisUnits: IUnit[] = [livingOcean]

export default solarisUnits
