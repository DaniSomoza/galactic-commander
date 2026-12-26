import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_TROOPS_SHIELD_RESEARCH: IResearch = {
  name: 'HUMAN_TROOPS_SHIELD_RESEARCH_NAME',
  description: 'HUMAN_TROOPS_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 130,
  bonus: {
    TROOPS_SHIELD_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_TROOPS_SHIELD_RESEARCH
