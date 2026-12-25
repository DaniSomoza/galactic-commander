import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_FLEET_CARGO_RESEARCH: IResearch = {
  name: 'HUMAN_FLEET_CARGO_RESEARCH_NAME',
  description: 'HUMAN_FLEET_CARGO_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 100,
  bonus: {
    FLEET_CARGO_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_FLEET_CARGO_RESEARCH
