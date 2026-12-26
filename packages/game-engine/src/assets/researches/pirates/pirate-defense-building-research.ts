import { IResearch } from '../../../domain/types/IResearch'

const PIRATE_DEFENSE_BUILDING_RESEARCH: IResearch = {
  name: 'PIRATE_DEFENSE_BUILDING_RESEARCH_NAME',
  description: 'PIRATE_DEFENSE_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'PIRATES_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 100,
  bonus: {
    DEFENSES_BUILDING_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default PIRATE_DEFENSE_BUILDING_RESEARCH
