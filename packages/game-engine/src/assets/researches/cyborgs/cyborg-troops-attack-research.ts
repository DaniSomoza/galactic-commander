import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_TROOPS_ATTACK_RESEARCH: IResearch = {
  name: 'CYBORG_TROOPS_ATTACK_RESEARCH_NAME',
  description: 'CYBORG_TROOPS_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 250_000,
  resourceCost: 190,
  bonus: { TROOPS_ATTACK_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_TROOPS_ATTACK_RESEARCH
