import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_FLEET_BUILDING_RESEARCH: IResearch = {
  name: 'CYBORG_FLEET_BUILDING_RESEARCH_NAME',
  description: 'CYBORG_FLEET_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 210_000,
  resourceCost: 210,
  bonus: { FLEET_BUILDING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_FLEET_BUILDING_RESEARCH
