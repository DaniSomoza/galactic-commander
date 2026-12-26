import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_FLEET_CARGO_RESEARCH: IResearch = {
  name: 'CYBORG_FLEET_CARGO_RESEARCH_NAME',
  description: 'CYBORG_FLEET_CARGO_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 100,
  bonus: { FLEET_CARGO_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_FLEET_CARGO_RESEARCH
