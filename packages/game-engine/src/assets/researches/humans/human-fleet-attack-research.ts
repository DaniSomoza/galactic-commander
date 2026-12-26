import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_FLEET_ATTACK_RESEARCH: IResearch = {
  name: 'HUMAN_FLEET_ATTACK_RESEARCH_NAME',
  description: 'HUMAN_FLEET_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 240_000,
  resourceCost: 200,
  bonus: {
    FLEET_ATTACK_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_FLEET_ATTACK_RESEARCH
