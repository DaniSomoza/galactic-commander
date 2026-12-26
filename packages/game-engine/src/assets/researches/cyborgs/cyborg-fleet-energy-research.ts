import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_FLEET_ENERGY_RESEARCH: IResearch = {
  name: 'CYBORG_FLEET_ENERGY_RESEARCH_NAME',
  description: 'CYBORG_FLEET_ENERGY_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 250_000,
  resourceCost: 200,
  bonus: {},
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: true
}

export default CYBORG_FLEET_ENERGY_RESEARCH
