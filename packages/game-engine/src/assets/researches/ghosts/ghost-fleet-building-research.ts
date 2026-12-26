import { IResearch } from '../../../domain/types/IResearch'

const GHOST_FLEET_BUILDING_RESEARCH: IResearch = {
  name: 'GHOST_FLEET_BUILDING_RESEARCH_NAME',
  description: 'GHOST_FLEET_BUILDING_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 250_000,
  resourceCost: 250,
  bonus: { FLEET_BUILDING_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_FLEET_BUILDING_RESEARCH
