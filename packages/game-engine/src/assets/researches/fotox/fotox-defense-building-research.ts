import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_DEFENSE_BUILDING_RESEARCH: IResearch = {
  name: 'FOTOX_DEFENSE_BUILDING_RESEARCH_NAME',
  description: 'FOTOX_DEFENSE_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 170_000,
  resourceCost: 110,
  bonus: { DEFENSES_BUILDING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_DEFENSE_BUILDING_RESEARCH
