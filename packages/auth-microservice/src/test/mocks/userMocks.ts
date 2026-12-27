import { IUser } from '../../types/User'

// Argon2id hash of the test password 'secret'
const TEST_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$HXy946yhkVhsHEEY2VN2Yg$d9x5+t+OwCVZQC2I7sTR1BDwQsvPXqFFdmSRQtA8z/Q'

export const UNCONFIRMED_USER: IUser = {
  email: 'unconfirmedUser@example.com',
  password: TEST_PASSWORD_HASH,
  username: 'unconfirmedUser',
  language: 'spanish',
  isActivated: false,
  isBanned: false,
  isAdmin: false,
  activationCode: 'unconfirmed-user-activation-code'
}

export const ACTIVE_USER: IUser = {
  email: 'activeUser@example.com',
  password: TEST_PASSWORD_HASH,
  username: 'activeUser',
  language: 'spanish',
  isActivated: true,
  isBanned: false,
  isAdmin: false,
  activationCode: 'active-user-activation-code',
  activatedAt: new Date()
}

export const BANNED_USER: IUser = {
  email: 'bannedUser@example.com',
  password: TEST_PASSWORD_HASH,
  username: 'bannedUser',
  language: 'spanish',
  isActivated: true,
  isBanned: true,
  isAdmin: false,
  activationCode: 'banned-user-activation-code',
  activatedAt: new Date()
}

export const ALL_USERS_MOCK = [UNCONFIRMED_USER, ACTIVE_USER, BANNED_USER]
