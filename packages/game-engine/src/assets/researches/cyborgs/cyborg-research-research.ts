import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_RESEARCH_RESEARCH: IResearch = {
  name: 'CYBORG_RESEARCH_RESEARCH_NAME',
  description: 'CYBORG_RESEARCH_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 230_000,
  resourceCost: 200,
  bonus: { RESEARCH_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_RESEARCH_RESEARCH
