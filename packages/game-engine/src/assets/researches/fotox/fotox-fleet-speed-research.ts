import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_FLEET_SPEED_RESEARCH: IResearch = {
  name: 'FOTOX_FLEET_SPEED_RESEARCH_NAME',
  description: 'FOTOX_FLEET_SPEED_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 270_000,
  resourceCost: 200,
  bonus: { FLEET_SPEED_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_FLEET_SPEED_RESEARCH
