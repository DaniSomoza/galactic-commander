import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_TROOPS_ATTACK_RESEARCH: IResearch = {
  name: 'FOTOX_TROOPS_ATTACK_RESEARCH_NAME',
  description: 'FOTOX_TROOPS_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 260_000,
  resourceCost: 200,
  bonus: { TROOPS_ATTACK_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_TROOPS_ATTACK_RESEARCH
