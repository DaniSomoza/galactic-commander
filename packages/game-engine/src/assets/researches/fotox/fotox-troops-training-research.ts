import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_TROOPS_TRAINING_RESEARCH: IResearch = {
  name: 'FOTOX_TROOPS_TRAINING_RESEARCH_NAME',
  description: 'FOTOX_TROOPS_TRAINING_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 240_000,
  resourceCost: 230,
  bonus: { TROOPS_TRAINING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_TROOPS_TRAINING_RESEARCH
