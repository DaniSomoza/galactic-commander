import { PlanetType } from 'game-api-microservice/src/types/Planet'
import { BuildUnitsType } from 'game-api-microservice/src/types/Unit'

// What a planet is building now: troops, spaceships and defenses, in this order
function getActiveBuilds({ unitBuild }: PlanetType): BuildUnitsType[] {
  const { troops, spaceships, defenses } = unitBuild

  return [troops, spaceships, defenses].flatMap(({ activeBuild }) => activeBuild ?? [])
}

export default getActiveBuilds
