import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_TROOPS_TRAINING_RESEARCH: IResearch = {
  name: 'CYBORG_TROOPS_TRAINING_RESEARCH_NAME',
  description: 'CYBORG_TROOPS_TRAINING_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 200,
  bonus: { TROOPS_TRAINING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_TROOPS_TRAINING_RESEARCH
