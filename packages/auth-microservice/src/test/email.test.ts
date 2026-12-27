import nodemailer from 'nodemailer'

const { sendActivationEmail } = jest.requireActual<typeof import('../lib/email')>('../lib/email')

const environment = { ...process.env }
const sendMail = jest.fn()
const link = 'https://game.example/user/activate?activationCode=code'

beforeEach(() => {
  sendMail.mockReset()
  jest
    .spyOn(nodemailer, 'createTransport')
    .mockReturnValue({ sendMail, close: jest.fn() } as unknown as ReturnType<
      typeof nodemailer.createTransport
    >)
})

afterEach(() => {
  process.env = { ...environment }
  jest.restoreAllMocks()
})

function configure(variables: Record<string, string>) {
  for (const name of ['HOST', 'PORT', 'FROM', 'USERNAME', 'PASSWORD']) {
    delete process.env['EMAIL_' + name]
  }
  Object.assign(process.env, variables)
}

it('uses Gmail with the account as the sender by default', async () => {
  configure({ EMAIL_USERNAME: 'game@example.org', EMAIL_PASSWORD: 'secret' })
  await sendActivationEmail('player@example.org', 'player', 'english', link)
  expect(nodemailer.createTransport).toHaveBeenCalledWith({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: { user: 'game@example.org', pass: 'secret' }
  })
  expect(sendMail.mock.calls[0][0]).toMatchObject({
    to: 'player@example.org',
    from: 'game@example.org',
    text: expect.stringContaining(link)
  })
})

it('uses the configured server and sender, also without an account', async () => {
  configure({ EMAIL_HOST: 'mail.example', EMAIL_PORT: '465', EMAIL_FROM: 'noreply@example.org' })
  await sendActivationEmail('player@example.org', 'player', 'english', link)
  expect(nodemailer.createTransport).toHaveBeenCalledWith({
    host: 'mail.example',
    port: 465,
    secure: true,
    auth: undefined
  })
  expect(sendMail.mock.calls[0][0].from).toBe('noreply@example.org')
})

it.each([
  [
    'spanish',
    'es',
    'Activa tu cuenta de Galactic Commander',
    'Hola, player:',
    'ignora este mensaje'
  ],
  ['english', 'en', 'Activate your Galactic Commander account', 'Hi player,', 'ignore this message']
] as const)('writes the email in %s', async (language, code, subject, greeting, ignore) => {
  await sendActivationEmail('player@example.org', 'player', language, link)
  const [email] = sendMail.mock.calls[0]
  expect(email.subject).toBe(subject)
  for (const body of [email.text, email.html]) {
    expect(body).toContain(greeting)
    expect(body).toContain(ignore)
    expect(body).toContain(link)
  }
  expect(email.html).toContain(`<html lang="${code}">`)
  // the button and the link to copy
  expect(email.html.split(`href="${link}"`)).toHaveLength(3)
})

describe('the log of an email', () => {
  const log = jest.fn()

  beforeEach(() => {
    log.mockReset()
    jest.spyOn(console, 'log').mockImplementation(log)
    jest.spyOn(console, 'error').mockImplementation(log)
    configure({ EMAIL_USERNAME: 'game@example.org', EMAIL_PASSWORD: 'secret' })
  })

  it('identifies the account of a failed email, without private data', async () => {
    sendMail.mockRejectedValue(
      Object.assign(new Error('550 player@example.org rejected'), {
        code: 'EENVELOPE',
        responseCode: 550,
        response: '550 player@example.org rejected',
        rejected: ['player@example.org']
      })
    )
    // the registration does not wait for the email, so it must never reject
    await expect(
      sendActivationEmail('player@example.org', 'player', 'english', link)
    ).resolves.toBeUndefined()
    expect(log.mock.calls).toEqual([
      ['Activation email NOT sent. User: player. Error: EENVELOPE. SMTP answer: 550']
    ])
  })

  it('says that an email was sent, without private data', async () => {
    sendMail.mockResolvedValue({ response: '250 OK player@example.org' })
    await sendActivationEmail('player@example.org', 'player', 'english', link)
    expect(log.mock.calls).toEqual([['Activation email sent. User: player']])
  })
})
