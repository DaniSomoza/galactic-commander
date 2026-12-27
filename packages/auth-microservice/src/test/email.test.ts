import nodemailer from 'nodemailer'

const { sendEmail } = jest.requireActual<typeof import('../lib/email')>('../lib/email')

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
  await sendEmail('player@example.org', 'player', link)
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
  await sendEmail('player@example.org', 'player', link)
  expect(nodemailer.createTransport).toHaveBeenCalledWith({
    host: 'mail.example',
    port: 465,
    secure: true,
    auth: undefined
  })
  expect(sendMail.mock.calls[0][0].from).toBe('noreply@example.org')
})
