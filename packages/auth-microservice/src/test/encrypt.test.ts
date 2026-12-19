import { generateHash, validateHash } from '../lib/encrypt'

const PHC_ARGON2ID_REGEX =
  /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/

describe('password hashing (Argon2id)', () => {
  it('generates an Argon2id hash in PHC format with the OWASP parameters', async () => {
    const hash = await generateHash('valid-password')

    expect(hash).toMatch(PHC_ARGON2ID_REGEX)
    expect(hash).not.toContain('valid-password')
  })

  it('uses a different salt for every hash', async () => {
    const firstHash = await generateHash('valid-password')
    const secondHash = await generateHash('valid-password')

    expect(firstHash).not.toEqual(secondHash)
  })

  it('validates the right password and rejects a wrong one', async () => {
    const hash = await generateHash('valid-password')

    expect(await validateHash('valid-password', hash)).toBe(true)
    expect(await validateHash('Valid-password', hash)).toBe(false)
    expect(await validateHash('', hash)).toBe(false)
  })

  it('validates hashes created with other Argon2id parameters (read from the hash)', async () => {
    // reference hash of 'secret' (argon2-cffi, m=65536, t=3, p=4)
    const referenceHash =
      '$argon2id$v=19$m=65536,t=3,p=4$MDEyMzQ1Njc4OWFiY2RlZg$s7HDvht1s+JaAdJ1qoLH/2c4KCL7V5DME2Cyd+d1XPI'

    expect(await validateHash('secret', referenceHash)).toBe(true)
    expect(await validateHash('wrong', referenceHash)).toBe(false)
  })

  it('rejects invalid and unsupported hashes (e.g. bcrypt)', async () => {
    const bcryptHash = '$2b$10$cxNGyMi0zmypkmpaT9hnhexRdr2B/.0sw92ws4D5vD74HPxYgILb.'

    expect(await validateHash('secret', bcryptHash)).toBe(false)
    expect(await validateHash('secret', '')).toBe(false)
    expect(await validateHash('secret', 'not-a-hash')).toBe(false)
    expect(await validateHash('secret', '$argon2i$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaA')).toBe(
      false
    )
  })
})
