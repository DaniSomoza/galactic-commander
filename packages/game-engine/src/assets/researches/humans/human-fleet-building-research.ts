import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_FLEET_BUILDING_RESEARCH: IResearch = {
  name: 'HUMAN_FLEET_BUILDING_RESEARCH_NAME',
  description: 'HUMAN_FLEET_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  resourceCost: 250,
  initialTime: 240_000,
  bonus: {
    FLEET_BUILDING_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_FLEET_BUILDING_RESEARCH
