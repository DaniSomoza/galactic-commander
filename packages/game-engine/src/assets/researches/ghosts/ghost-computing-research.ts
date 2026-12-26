import { IResearch } from '../../../domain/types/IResearch'

const GHOST_COMPUTING_RESEARCH: IResearch = {
  name: 'GHOST_COMPUTING_RESEARCH_NAME',
  description: 'GHOST_COMPUTING_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 110,
  bonus: { MAX_FLEETS_ALLOWED_BONUS: 1 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_COMPUTING_RESEARCH
