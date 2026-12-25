import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_FLEET_SHIELD_RESEARCH: IResearch = {
  name: 'HUMAN_FLEET_SHIELD_RESEARCH_NAME',
  description: 'HUMAN_FLEET_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 220,
  bonus: {
    FLEET_SHIELD_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_FLEET_SHIELD_RESEARCH
