import { IResearch } from '../../../domain/types/IResearch'

const GHOST_TROOPS_SHIELD_RESEARCH: IResearch = {
  name: 'GHOST_TROOPS_SHIELD_RESEARCH_NAME',
  description: 'GHOST_TROOPS_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 180_000,
  resourceCost: 120,
  bonus: { TROOPS_SHIELD_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_TROOPS_SHIELD_RESEARCH
