export type AllianceCommand =
  | { action: 'create'; name: string }
  | { action: 'invite' | 'kick'; allianceId: string; target: string }
  | { action: 'edit'; allianceId: string; description: string; cover: string }
  | { action: 'accept'; messageId: string }
  | { action: 'leave'; allianceId: string }

export type Invitation = {
  allianceId: string
  name: string
  sender: string
  expiresAt: number
  accepted: boolean
}
export const allianceNamePattern = /^[A-Za-z0-9 _-]{2,40}$/
