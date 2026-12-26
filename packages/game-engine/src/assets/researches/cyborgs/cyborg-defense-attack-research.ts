import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_DEFENSE_ATTACK_RESEARCH: IResearch = {
  name: 'CYBORG_DEFENSE_ATTACK_RESEARCH_NAME',
  description: 'CYBORG_DEFENSE_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 100,
  bonus: { DEFENSES_ATTACK_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_DEFENSE_ATTACK_RESEARCH
