import { IResearch } from '../../../domain/types/IResearch'

const PIRATE_TROOPS_SHIELD_RESEARCH: IResearch = {
  name: 'PIRATE_TROOPS_SHIELD_RESEARCH_NAME',
  description: 'PIRATE_TROOPS_SHIELD_RESEARCH_DESCRIPTION',
  raceName: 'PIRATES_RACE_NAME',
  initialTime: 200_000,
  resourceCost: 150,
  bonus: {
    TROOPS_SHIELD_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default PIRATE_TROOPS_SHIELD_RESEARCH
