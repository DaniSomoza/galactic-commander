import { IResearch } from '../../../domain/types/IResearch'

const GHOST_DEFENSE_SHIELD_RESEARCH: IResearch = {
  name: 'GHOST_DEFENSE_SHIELD_RESEARCH_NAME',
  description: 'GHOST_DEFENSE_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 140_000,
  resourceCost: 120,
  bonus: { DEFENSES_SHIELD_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_DEFENSE_SHIELD_RESEARCH
