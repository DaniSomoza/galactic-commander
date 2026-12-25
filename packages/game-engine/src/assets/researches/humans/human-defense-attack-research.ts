import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_DEFENSE_ATTACK_RESEARCH: IResearch = {
  name: 'HUMAN_DEFENSE_ATTACK_RESEARCH_NAME',
  description: 'HUMAN_DEFENSE_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  resourceCost: 100,
  initialTime: 190_000,
  bonus: {
    DEFENSES_ATTACK_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_DEFENSE_ATTACK_RESEARCH
