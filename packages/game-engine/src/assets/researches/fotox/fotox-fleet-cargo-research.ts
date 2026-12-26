import { IResearch } from '../../../domain/types/IResearch'

const FOTOX_FLEET_CARGO_RESEARCH: IResearch = {
  name: 'FOTOX_FLEET_CARGO_RESEARCH_NAME',
  description: 'FOTOX_FLEET_CARGO_RESEARCH_DESCRIPTION',
  raceName: 'FOTOX_RACE_NAME',
  initialTime: 190_000,
  resourceCost: 130,
  bonus: { FLEET_CARGO_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default FOTOX_FLEET_CARGO_RESEARCH
