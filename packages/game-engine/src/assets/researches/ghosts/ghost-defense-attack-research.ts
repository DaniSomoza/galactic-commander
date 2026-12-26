import { IResearch } from '../../../domain/types/IResearch'

const GHOST_DEFENSE_ATTACK_RESEARCH: IResearch = {
  name: 'GHOST_DEFENSE_ATTACK_RESEARCH_NAME',
  description: 'GHOST_DEFENSE_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 110,
  bonus: { DEFENSES_ATTACK_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_DEFENSE_ATTACK_RESEARCH
