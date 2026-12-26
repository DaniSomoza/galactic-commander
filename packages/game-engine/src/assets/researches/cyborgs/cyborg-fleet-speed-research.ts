import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_FLEET_SPEED_RESEARCH: IResearch = {
  name: 'CYBORG_FLEET_SPEED_RESEARCH_NAME',
  description: 'CYBORG_FLEET_SPEED_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 250_000,
  resourceCost: 200,
  bonus: { FLEET_SPEED_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_FLEET_SPEED_RESEARCH
