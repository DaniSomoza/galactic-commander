import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_DEFENSE_HULL_RESEARCH: IResearch = {
  name: 'HUMAN_DEFENSE_HULL_RESEARCH_NAME',
  description: 'HUMAN_DEFENSE_HULL_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 140_000,
  resourceCost: 100,
  bonus: {
    DEFENSES_HULL_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_DEFENSE_HULL_RESEARCH
