import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_FLEET_HULL_RESEARCH: IResearch = {
  name: 'FOTOX_FLEET_HULL_RESEARCH_NAME',
  description: 'FOTOX_FLEET_HULL_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 170,
  bonus: { FLEET_HULL_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_FLEET_HULL_RESEARCH
