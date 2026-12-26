import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_DEFENSE_SHIELD_RESEARCH: IResearch = {
  name: 'CYBORG_DEFENSE_SHIELD_RESEARCH_NAME',
  description: 'CYBORG_DEFENSE_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 160_000,
  resourceCost: 150,
  bonus: { DEFENSES_SHIELD_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_DEFENSE_SHIELD_RESEARCH
