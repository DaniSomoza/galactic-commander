import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_FLEET_HULL_RESEARCH: IResearch = {
  name: 'HUMAN_FLEET_HULL_RESEARCH_NAME',
  description: 'HUMAN_FLEET_HULL_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 150,
  bonus: {
    FLEET_HULL_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_FLEET_HULL_RESEARCH
