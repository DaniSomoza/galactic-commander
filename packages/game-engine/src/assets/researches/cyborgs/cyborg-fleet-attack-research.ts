import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_FLEET_ATTACK_RESEARCH: IResearch = {
  name: 'CYBORG_FLEET_ATTACK_RESEARCH_NAME',
  description: 'CYBORG_FLEET_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 220_000,
  resourceCost: 180,
  bonus: { FLEET_ATTACK_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_FLEET_ATTACK_RESEARCH
