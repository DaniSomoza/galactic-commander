import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_TROOPS_TRAINING_RESEARCH: IResearch = {
  name: 'HUMAN_TROOPS_TRAINING_RESEARCH_NAME',
  description: 'HUMAN_TROOPS_TRAINING_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 220_000,
  resourceCost: 220,
  bonus: {
    TROOPS_TRAINING_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_TROOPS_TRAINING_RESEARCH
