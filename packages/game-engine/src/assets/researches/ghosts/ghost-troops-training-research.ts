import { IResearch } from '../../../domain/types/IResearch'

const GHOST_TROOPS_TRAINING_RESEARCH: IResearch = {
  name: 'GHOST_TROOPS_TRAINING_RESEARCH_NAME',
  description: 'GHOST_TROOPS_TRAINING_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 230_000,
  resourceCost: 230,
  bonus: { TROOPS_TRAINING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_TROOPS_TRAINING_RESEARCH
