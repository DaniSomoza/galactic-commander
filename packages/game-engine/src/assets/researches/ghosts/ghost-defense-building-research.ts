import { IResearch } from '../../../domain/types/IResearch'

const GHOST_DEFENSE_BUILDING_RESEARCH: IResearch = {
  name: 'GHOST_DEFENSE_BUILDING_RESEARCH_NAME',
  description: 'GHOST_DEFENSE_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 100,
  bonus: { DEFENSES_BUILDING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_DEFENSE_BUILDING_RESEARCH
