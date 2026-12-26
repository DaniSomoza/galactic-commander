import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_TROOPS_ATTACK_RESEARCH: IResearch = {
  name: 'HUMAN_TROOPS_ATTACK_RESEARCH_NAME',
  description: 'HUMAN_TROOPS_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 260_000,
  resourceCost: 200,
  bonus: {
    TROOPS_ATTACK_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_TROOPS_ATTACK_RESEARCH
