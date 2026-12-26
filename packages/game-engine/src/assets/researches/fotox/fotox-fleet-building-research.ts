import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_FLEET_BUILDING_RESEARCH: IResearch = {
  name: 'FOTOX_FLEET_BUILDING_RESEARCH_NAME',
  description: 'FOTOX_FLEET_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 250_000,
  resourceCost: 230,
  bonus: { FLEET_BUILDING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_FLEET_BUILDING_RESEARCH
