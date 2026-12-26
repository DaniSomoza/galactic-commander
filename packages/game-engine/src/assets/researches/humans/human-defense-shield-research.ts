import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_DEFENSE_SHIELD_RESEARCH: IResearch = {
  name: 'HUMAN_DEFENSE_SHIELD_RESEARCH_NAME',
  description: 'HUMAN_DEFENSE_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 130,
  bonus: {
    DEFENSES_SHIELD_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_DEFENSE_SHIELD_RESEARCH
