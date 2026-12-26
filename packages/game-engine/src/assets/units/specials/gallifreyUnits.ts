import { IUnit } from '../../../domain/types/IUnit'

// The Doctor (Hero Infantry)
const theDoctorHero: IUnit = {
  name: 'TROOP_THE_DOCTOR_HERO_NAME',
  description: 'TROOP_THE_DOCTOR_HERO_DESCRIPTION',

  type: 'TROOP',
  subtype: 'INFANTRY',

  resourceCost: 2_500,
  energyCost: 0,
  buildBaseTime: 1_200_000,

  stats: {
    attack: 1,
    shield: 100,
    health: 800,
    speed: 0,
    cargo: 0,
    starFighterCapacity: 0,
    troopsCapacity: 0
  },

  isHero: true,
  isInvisible: false,
  isOrganic: false,
  isCapturable: false,
  isKamikaze: false,
  isAirborne: false,
  isSpecial: true,
  hasShieldPiercing: false,

  requirements: { researches: [] },

  specials: [],

  bonus: {
    RESEARCH_BONUS: 15,
    TROOPS_HEALTH_REGENERATION_BONUS: 15
  }
}

const gallifreyUnits: IUnit[] = [theDoctorHero]

export default gallifreyUnits
