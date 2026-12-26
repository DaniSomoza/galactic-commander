import { IBonus } from 'game-engine/dist/domain/types/IBonus'

import { ResearchType } from './Research'
import { SpecialType } from './Special'
import { UnitType } from './Unit'

type Aggressive = 'Aggressive'
type Defensive = 'Defensive'
type Explorer = 'Explorer'
type Trader = 'Trader'
type Scientist = 'Scientist'
type Stealth = 'Stealth'
type Raiders = 'Raiders'
type Colonizer = 'Colonizer'

export type RaceTags =
  Aggressive | Defensive | Explorer | Trader | Scientist | Raiders | Stealth | Colonizer

export type RaceType = {
  name: string
  description: string
  tags: RaceTags[]
  isAvailable: boolean
  maxPlanetsAllowed: number
  baseFleetEnergy: number
  baseTroopsPopulation: number
  baseResources: number
  resourceName: string
  intergalacticTravelThreshold: number
  researches: ResearchType[]
  bonus: IBonus

  units: UnitType[]
  specials: SpecialType[]
}
export type getGameInfoResponseType = { races: RaceType[] }
