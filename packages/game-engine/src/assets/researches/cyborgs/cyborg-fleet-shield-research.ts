import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_FLEET_SHIELD_RESEARCH: IResearch = {
  name: 'CYBORG_FLEET_SHIELD_RESEARCH_NAME',
  description: 'CYBORG_FLEET_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 180_000,
  resourceCost: 250,
  bonus: { FLEET_SHIELD_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_FLEET_SHIELD_RESEARCH
