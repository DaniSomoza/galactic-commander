import { IResearch } from '../../../domain/types/IResearch'

const GHOST_FLEET_ATTACK_RESEARCH: IResearch = {
  name: 'GHOST_FLEET_ATTACK_RESEARCH_NAME',
  description: 'GHOST_FLEET_ATTACK_RESEARCH_DESCRIPTION',
  raceName: 'GHOSTS_RACE_NAME',
  initialTime: 240_000,
  resourceCost: 210,
  bonus: { FLEET_ATTACK_BONUS: 10 },
  isTroopsPopulationResearch: false,
  isFleetEnergyResearch: false
}

export default GHOST_FLEET_ATTACK_RESEARCH
