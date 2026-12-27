// Shown in the reports instead of the race of a player.
export const INDEPENDENT_GARRISON_RACE = 'INDEPENDENT_GARRISON'

// Report-local identity. Account names are alphanumeric, so players cannot impersonate it.
export default function independentGarrison(index: number) {
  return `NPC #${index + 1}`
}
