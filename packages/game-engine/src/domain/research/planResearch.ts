import completionTime from '../tasks/completionTime'
import computedBonus from '../bonus/computedBonus'
import calculateResearchDuration from './calculateResearchDuration'
import calculateResearchResourceCost from '../resources/calculateResearchResourceCost'
import GameEngineError from '../errors/GameEngineError'
import { IPlayer } from '../types/IPlayer'
import { IResearch } from '../types/IResearch'

type ResearchWithId = IResearch & { _id: { toString(): string } }
export default function planResearch<R extends ResearchWithId>(
  player: Pick<IPlayer, 'perks' | 'researches'> & {
    race: { researches: R[] }
    planets: { principal: { resources: number } }
  },
  researchId: string,
  second: number
) {
  if (player.researches.activeResearch) {
    throw new GameEngineError('PLAYER_ALREADY_RESEARCHING')
  }

  const research = player.race.researches.find((research) => research._id.toString() === researchId)

  if (!research) {
    throw new GameEngineError('INVALID_RESEARCH')
  }

  const playerResearch = player.researches.researched.find(
    (playerResearch) => playerResearch.research.name === research.name
  )

  const level = playerResearch?.level || 0

  const researchResourceCost = calculateResearchResourceCost(research, level)

  const hasEnoughResources = player.planets.principal.resources >= researchResourceCost

  // the next research of the queue is started by the error handler (processStartResearchTaskError)
  if (!hasEnoughResources) {
    throw new GameEngineError('NO_RESOURCES_AVAILABLE')
  }

  const researchBonus = computedBonus(player.perks, 'RESEARCH_BONUS')
  const researchDuration = calculateResearchDuration(research.initialTime, level, researchBonus)

  const executeTaskAt = completionTime(second, researchDuration, 'INVALID_RESEARCH_DURATION')

  return { research, level: level + 1, researchResourceCost, researchDuration, executeTaskAt }
}
