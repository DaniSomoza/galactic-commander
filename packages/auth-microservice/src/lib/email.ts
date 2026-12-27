import nodemailer from 'nodemailer'

// TODO: createActivationUserEmail()

const DEFAULT_HOST = 'smtp.gmail.com'
const DEFAULT_PORT = 587
const SECURE_PORT = 465

async function sendEmail(userEmail: string, username: string, activationLink: string) {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_FROM, EMAIL_USERNAME, EMAIL_PASSWORD } = process.env
  const port = Number(EMAIL_PORT) || DEFAULT_PORT

  const transporter = nodemailer.createTransport({
    host: EMAIL_HOST || DEFAULT_HOST,
    port,
    secure: port === SECURE_PORT,
    // a local mail catcher has no account
    auth: EMAIL_USERNAME ? { user: EMAIL_USERNAME, pass: EMAIL_PASSWORD } : undefined
  })

  const email = {
    to: userEmail,
    from: EMAIL_FROM || EMAIL_USERNAME,
    subject: 'Activate your new account',
    text: `Hi, please ${username} activate your account using this link: ${activationLink}`,
    html: ` <b>Hi, please ${username} activate your account using this link: </b> <a href="${activationLink}">Activate Account</a>`
  }

  try {
    await transporter.sendMail(email)
    console.log(`Activation email sent. User: ${username}`)
  } catch (error) {
    // Only the username and the codes: the other fields can have the email of the player.
    const { code, responseCode } = error as { code?: string; responseCode?: number }
    console.error(
      `Activation email NOT sent. User: ${username}. Error: ${code}. SMTP answer: ${responseCode ?? 'none'}`
    )
  } finally {
    transporter.close()
  }
}

export { sendEmail }
