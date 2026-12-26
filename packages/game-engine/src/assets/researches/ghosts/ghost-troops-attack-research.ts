import { IResearch } from '../../../domain/types/IResearch'

const GHOST_TROOPS_ATTACK_RESEARCH: IResearch = {
  name: 'GHOST_TROOPS_ATTACK_RESEARCH_NAME',
  description: 'GHOST_TROOPS_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 250_000,
  resourceCost: 200,
  bonus: { TROOPS_ATTACK_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_TROOPS_ATTACK_RESEARCH
