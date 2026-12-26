import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_FLEET_ENERGY_RESEARCH: IResearch = {
  name: 'HUMAN_FLEET_ENERGY_RESEARCH_NAME',
  description: 'HUMAN_FLEET_ENERGY_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 250_000,
  resourceCost: 200,
  bonus: {},
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: true
}

export default HUMAN_FLEET_ENERGY_RESEARCH
