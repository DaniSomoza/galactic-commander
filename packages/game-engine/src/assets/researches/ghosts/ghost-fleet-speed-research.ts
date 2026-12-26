import { IResearch } from '../../../domain/types/IResearch'

const GHOST_FLEET_SPEED_RESEARCH: IResearch = {
  name: 'GHOST_FLEET_SPEED_RESEARCH_NAME',
  description: 'GHOST_FLEET_SPEED_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 220_000,
  resourceCost: 180,
  bonus: { FLEET_SPEED_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_FLEET_SPEED_RESEARCH
