import { PlanetCoordinatesType } from 'game-api-microservice/src/types/Planet'
import {
  GALAXIES,
  PLANETS_PER_SYSTEM,
  SECTORS_PER_GALAXIES,
  SYSTEM_PER_SECTORS
} from 'game-engine/src/domain/types/IPlanet'
type CoordinateKey = keyof PlanetCoordinatesType

export const MAX_COORDINATES: Record<CoordinateKey, number> = {
  galaxy: GALAXIES,
  sector: SECTORS_PER_GALAXIES,
  system: SYSTEM_PER_SECTORS,
  planet: PLANETS_PER_SYSTEM
}

export const COORDINATE_KEYS: CoordinateKey[] = ['galaxy', 'sector', 'system', 'planet']

export const COORDINATE_LABELS: Record<CoordinateKey, string> = {
  galaxy: 'GALAXY_SELECTOR_LABEL',
  sector: 'SECTOR_SELECTOR_LABEL',
  system: 'SYSTEM_SELECTOR_LABEL',
  planet: 'PLANET_SELECTOR_LABEL'
}

export function isValidCoordinates(coordinates: PlanetCoordinatesType): boolean {
  return COORDINATE_KEYS.every((key) => {
    const value = coordinates[key]
    return Number.isInteger(value) && value >= 1 && value <= MAX_COORDINATES[key]
  })
}
