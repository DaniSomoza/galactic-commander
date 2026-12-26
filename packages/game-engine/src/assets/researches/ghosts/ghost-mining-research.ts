import { IResearch } from '../../../domain/types/IResearch'

const GHOST_MINING_RESEARCH: IResearch = {
  name: 'GHOST_MINING_RESEARCH_NAME',
  description: 'GHOST_MINING_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 210_000,
  resourceCost: 160,
  bonus: { RESOURCE_PRODUCTION_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_MINING_RESEARCH
