import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_TROOPS_SHIELD_RESEARCH: IResearch = {
  name: 'CYBORG_TROOPS_SHIELD_RESEARCH_NAME',
  description: 'CYBORG_TROOPS_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 220_000,
  resourceCost: 160,
  bonus: { TROOPS_SHIELD_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_TROOPS_SHIELD_RESEARCH
