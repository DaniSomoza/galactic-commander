import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_COMPUTING_RESEARCH: IResearch = {
  name: 'CYBORG_COMPUTING_RESEARCH_NAME',
  description: 'CYBORG_COMPUTING_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 180_000,
  resourceCost: 90,
  bonus: { MAX_FLEETS_ALLOWED_BONUS: 1 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_COMPUTING_RESEARCH
