type Presence = { id: string; stationedAt: number; side: string; troops: number }

// null means neutral. An absent, unaffiliated owner has no participating side (undefined).
export default function surfaceControl(ownerSide: string | null | undefined, present: Presence[]) {
  if (ownerSide !== null) {
    return ownerSide
  }
  return present
    .filter((p) => p.troops > 0)
    .sort((a, b) => a.stationedAt - b.stationedAt || a.id.localeCompare(b.id))[0]?.side
}
