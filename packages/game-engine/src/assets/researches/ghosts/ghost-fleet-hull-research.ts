import { IResearch } from '../../../domain/types/IResearch'

const GHOST_FLEET_HULL_RESEARCH: IResearch = {
  name: 'GHOST_FLEET_HULL_RESEARCH_NAME',
  description: 'GHOST_FLEET_HULL_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 180_000,
  resourceCost: 200,
  bonus: { FLEET_HULL_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_FLEET_HULL_RESEARCH
