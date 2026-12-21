// Report-local identity. Account names are alphanumeric, so players cannot impersonate it.
export default function independentGarrison(index: number) {
  return `NPC #${index + 1}`
}
