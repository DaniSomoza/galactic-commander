import type { findAlliance } from 'game-engine/dist/infrastructure/mongodb/repositories/allianceRepository'
export default function cleanAllianceFields(
  result: Awaited<ReturnType<typeof findAlliance>>,
  playerId: string
) {
  if (!result) {
    return null
  }
  const { alliance, members } = result
  return {
    id: String(alliance._id),
    name: alliance.name,
    description: alliance.description,
    cover: alliance.cover,
    isFounder: alliance.founder === playerId,
    members
  }
}
export type AllianceView = NonNullable<ReturnType<typeof cleanAllianceFields>>
