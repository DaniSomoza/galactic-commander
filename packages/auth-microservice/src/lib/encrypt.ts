import { argon2, randomBytes, timingSafeEqual } from 'crypto'
import { promisify } from 'util'

const argon2Async = promisify(argon2)

// Argon2id (node:crypto, Node.js >= 24.7) with the minimum parameters recommended by OWASP:
// 19 MiB of memory, 2 iterations and 1 degree of parallelism
// https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
const ARGON2_ALGORITHM = 'argon2id'
const ARGON2_VERSION = 19 // 0x13
const ARGON2_MEMORY = 19_456 // KiB
const ARGON2_PASSES = 2
const ARGON2_PARALLELISM = 1
const ARGON2_TAG_LENGTH = 32 // bytes
const SALT_LENGTH = 16 // bytes

type Argon2Hash = {
  memory: number
  passes: number
  parallelism: number
  salt: Buffer
  hash: Buffer
}

async function deriveKey(
  password: string,
  salt: Buffer,
  {
    memory,
    passes,
    parallelism,
    tagLength
  }: Omit<Argon2Hash, 'salt' | 'hash'> & {
    tagLength: number
  }
): Promise<Buffer> {
  return argon2Async(ARGON2_ALGORITHM, {
    message: password,
    nonce: salt,
    memory,
    passes,
    parallelism,
    tagLength
  })
}

// PHC string format: $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash> (base64 without padding).
// The parameters are stored with the hash, so they can be increased in the future without
// breaking the existing passwords
export async function generateHash(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH)

  const hash = await deriveKey(password, salt, {
    memory: ARGON2_MEMORY,
    passes: ARGON2_PASSES,
    parallelism: ARGON2_PARALLELISM,
    tagLength: ARGON2_TAG_LENGTH
  })

  const parameters = `m=${ARGON2_MEMORY},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}`

  return `$${ARGON2_ALGORITHM}$v=${ARGON2_VERSION}$${parameters}$${toBase64(salt)}$${toBase64(hash)}`
}

export async function validateHash(password: string, encodedHash: string): Promise<boolean> {
  const argon2Hash = parseArgon2Hash(encodedHash)

  // invalid or unsupported hashes (e.g. bcrypt hashes) never match
  if (!argon2Hash) {
    return false
  }

  const { salt, hash, ...parameters } = argon2Hash

  const derivedKey = await deriveKey(password, salt, { ...parameters, tagLength: hash.length })

  return timingSafeEqual(derivedKey, hash)
}

const ARGON2_HASH_REGEX =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/

function parseArgon2Hash(encodedHash: string): Argon2Hash | null {
  const match = ARGON2_HASH_REGEX.exec(encodedHash)

  if (!match) {
    return null
  }

  const [, memory, passes, parallelism, salt, hash] = match

  return {
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
    salt: Buffer.from(salt, 'base64'),
    hash: Buffer.from(hash, 'base64')
  }
}

function toBase64(buffer: Buffer): string {
  return buffer.toString('base64').replace(/=+$/, '')
}
