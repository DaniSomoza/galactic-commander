import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_DEFENSE_BUILDING_RESEARCH: IResearch = {
  name: 'CYBORG_DEFENSE_BUILDING_RESEARCH_NAME',
  description: 'CYBORG_DEFENSE_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 130_000,
  resourceCost: 90,
  bonus: { DEFENSES_BUILDING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_DEFENSE_BUILDING_RESEARCH
