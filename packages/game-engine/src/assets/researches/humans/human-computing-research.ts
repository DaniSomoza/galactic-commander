import { IResearch } from '../../../domain/types/IResearch'

const HUMAN_COMPUTING_RESEARCH: IResearch = {
  name: 'HUMAN_COMPUTING_RESEARCH_NAME',
  description: 'HUMAN_COMPUTING_RESEARCH_DESCRIPTION',
  raceName: 'HUMANS_RACE_NAME',
  bonus: {
    MAX_FLEETS_ALLOWED_BONUS: 1
  },
  resourceCost: 100,
  initialTime: 200_000,
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default HUMAN_COMPUTING_RESEARCH
