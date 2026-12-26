import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_DEFENSE_BUILDING_RESEARCH: IResearch = {
  name: 'HUMAN_DEFENSE_BUILDING_RESEARCH_NAME',
  description: 'HUMAN_DEFENSE_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 140_000,
  resourceCost: 90,
  bonus: {
    DEFENSES_BUILDING_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_DEFENSE_BUILDING_RESEARCH
