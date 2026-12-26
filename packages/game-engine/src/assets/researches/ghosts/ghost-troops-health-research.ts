import { IResearch } from '../../../domain/types/IResearch'

const GHOST_TROOPS_HEALTH_RESEARCH: IResearch = {
  name: 'GHOST_TROOPS_HEALTH_RESEARCH_NAME',
  description: 'GHOST_TROOPS_HEALTH_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 230_000,
  resourceCost: 140,
  bonus: { TROOPS_HEALTH_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_TROOPS_HEALTH_RESEARCH
