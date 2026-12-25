import { IResearch } from '../../../domain/types/IResearch'

const PIRATE_DEFENSE_HULL_RESEARCH: IResearch = {
  name: 'PIRATE_DEFENSE_HULL_RESEARCH_NAME',
  description: 'PIRATE_DEFENSE_HULL_RESEARCH_DESCRIPTION',
  raceName: 'PIRATES_RACE_NAME',
  initialTime: 150_000,
  resourceCost: 100,
  bonus: {
    DEFENSES_HULL_BONUS: 10
  },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default PIRATE_DEFENSE_HULL_RESEARCH
