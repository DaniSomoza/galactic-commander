type RaceTraits = {
  strengths: string[]
  weaknesses: string[]
}

// Translation keys with the strong and weak points of the units of each race, for the race
// selection. They follow the design of docs/alpha/08-races-content.md: review them if it changes.
const raceTraits: Record<string, RaceTraits> = {
  PIRATES_RACE_NAME: {
    strengths: ['RACE_TRAIT_FAST_SHIPS', 'RACE_TRAIT_LARGE_CARGO', 'RACE_TRAIT_BEST_HEROES'],
    weaknesses: ['RACE_TRAIT_WEAK_SHIPS', 'RACE_TRAIT_FEW_DEFENSES', 'RACE_TRAIT_SLOW_BUILDING']
  },
  HUMANS_RACE_NAME: {
    strengths: ['RACE_TRAIT_BEST_DEFENSES', 'RACE_TRAIT_STRONG_SHIELDS', 'RACE_TRAIT_PARATROOPERS'],
    weaknesses: ['RACE_TRAIT_SLOW_SHIPS', 'RACE_TRAIT_PIERCED_SHIELDS']
  },
  CYBORGS_RACE_NAME: {
    strengths: ['RACE_TRAIT_CHEAP_UNITS', 'RACE_TRAIT_SHIELD_PIERCING', 'RACE_TRAIT_LARGE_ARMIES'],
    weaknesses: ['RACE_TRAIT_SMALL_UNITS', 'RACE_TRAIT_WEAK_TROOPS']
  },
  FOTOX_RACE_NAME: {
    strengths: [
      'RACE_TRAIT_REGENERATION',
      'RACE_TRAIT_IMMUNE_TO_PIERCING',
      'RACE_TRAIT_STRONG_TROOPS'
    ],
    weaknesses: ['RACE_TRAIT_NO_SHIELDS', 'RACE_TRAIT_SMALL_CARGO']
  },
  GHOSTS_RACE_NAME: {
    strengths: ['RACE_TRAIT_INVISIBLE', 'RACE_TRAIT_FASTEST_SHIPS', 'RACE_TRAIT_BEST_SHIELDS'],
    weaknesses: ['RACE_TRAIT_PIERCED_SHIELDS', 'RACE_TRAIT_SMALL_CAPACITY', 'RACE_TRAIT_DETECTABLE']
  }
}

export default raceTraits
