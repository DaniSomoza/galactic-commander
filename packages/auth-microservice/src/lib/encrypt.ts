import bcrypt from 'bcrypt'

const DEFAULT_SALT_ROUNDS = 12

function getSaltRounds(): number {
  const saltRounds = Number(process.env.SALT_ROUNDS)

  return Number.isInteger(saltRounds) && saltRounds >= 10 ? saltRounds : DEFAULT_SALT_ROUNDS
}

export async function generateHash(input: string) {
  return bcrypt.hash(input, getSaltRounds())
}

export async function validateHash(input: string, hash: string) {
  return bcrypt.compare(input, hash)
}
