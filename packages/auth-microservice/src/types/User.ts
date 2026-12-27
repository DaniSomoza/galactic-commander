// The languages of the frontend translations. The emails are written in all of them.
export const LANGUAGES = ['spanish', 'english'] as const
export type Language = (typeof LANGUAGES)[number]

export interface IUser {
  username: string
  email: string
  language: Language
  password: string
  activationCode: string
  isActivated: boolean
  isAdmin: boolean
  isBanned: boolean
  createdAt?: Date
  activatedAt?: Date
  bannedAt?: Date
  lastLoginDate?: Date
}

export type UserType = Pick<
  IUser,
  | 'username'
  | 'email'
  | 'language'
  | 'isActivated'
  | 'isAdmin'
  | 'isBanned'
  | 'createdAt'
  | 'activatedAt'
  | 'bannedAt'
  | 'lastLoginDate'
>

export type CreateUserData = {
  email: string
  username: string
  password: string
  language: Language
}

export type activateUserData = {
  activationCode: string
}

export type loginData = {
  email: string
  password: string
}

export type createUserResponseType = { user: UserType }
export type userActivationResponseType = { user: UserType }
export type LoginResponseType = { user: UserType; sessionToken: string }
export type getUserResponseType = { user: UserType }
