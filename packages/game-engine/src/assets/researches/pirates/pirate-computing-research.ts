import { IResearch } from '../../../domain/types/IResearch'

const PIRATE_COMPUTING_RESEARCH: IResearch = {
  name: 'PIRATE_COMPUTING_RESEARCH_NAME',
  description: 'PIRATE_COMPUTING_RESEARCH_DESCRIPTION',
  raceName: 'PIRATES_RACE_NAME',
  bonus: {
    MAX_FLEETS_ALLOWED_BONUS: 1
  },
  resourceCost: 100,
  initialTime: 200_000,
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default PIRATE_COMPUTING_RESEARCH
