import { IResearch } from '../../../domain/types/IResearch'

const CYBORG_MINING_RESEARCH: IResearch = {
  name: 'CYBORG_MINING_RESEARCH_NAME',
  description: 'CYBORG_MINING_RESEARCH_DESCRIPTION',
  raceName: 'CYBORGS_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 150,
  bonus: { RESOURCE_PRODUCTION_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default CYBORG_MINING_RESEARCH
