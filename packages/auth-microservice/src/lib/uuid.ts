import { randomUUID } from 'crypto'

export function generateActivationCode(): string {
  return randomUUID()
}
