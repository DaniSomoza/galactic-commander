import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_DEFENSE_ATTACK_RESEARCH: IResearch = {
  name: 'FOTOX_DEFENSE_ATTACK_RESEARCH_NAME',
  description: 'FOTOX_DEFENSE_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 220_000,
  resourceCost: 110,
  bonus: { DEFENSES_ATTACK_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_DEFENSE_ATTACK_RESEARCH
