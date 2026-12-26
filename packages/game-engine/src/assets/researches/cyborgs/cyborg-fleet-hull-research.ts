import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_FLEET_HULL_RESEARCH: IResearch = {
  name: 'CYBORG_FLEET_HULL_RESEARCH_NAME',
  description: 'CYBORG_FLEET_HULL_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 150,
  bonus: { FLEET_HULL_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_FLEET_HULL_RESEARCH
