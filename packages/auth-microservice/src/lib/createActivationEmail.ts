import { Language } from '../types/User'

type EmailTexts = {
  htmlLanguage: string
  subject: string
  greeting: (username: string) => string
  welcome: string
  activate: string
  button: string
  copyLink: string
  ignore: string
}

const TEXTS: Record<Language, EmailTexts> = {
  spanish: {
    htmlLanguage: 'es',
    subject: 'Activa tu cuenta de Galactic Commander',
    greeting: (username) => `Hola, ${username}:`,
    welcome:
      'Gracias por registrarte en Galactic Commander, un juego de estrategia espacial en el que investigas tecnologías, construyes flotas y conquistas planetas junto a otros jugadores.',
    activate: 'Solo falta un paso: activa tu cuenta para elegir tu raza y empezar a jugar.',
    button: 'Activar mi cuenta',
    copyLink: 'Si el botón no funciona, copia este enlace en tu navegador:',
    ignore: 'Si no te has registrado, ignora este mensaje y la cuenta no se activará.'
  },
  english: {
    htmlLanguage: 'en',
    subject: 'Activate your Galactic Commander account',
    greeting: (username) => `Hi ${username},`,
    welcome:
      'Thank you for joining Galactic Commander, a space strategy game where you research technologies, build fleets and conquer planets with other players.',
    activate:
      'There is only one step left: activate your account to choose your race and start playing.',
    button: 'Activate my account',
    copyLink: 'If the button does not work, copy this link into your browser:',
    ignore: 'If you did not register, ignore this message and the account will not be activated.'
  }
}

// The username only has letters and numbers, and the link is made by the server, so they are safe in
// HTML. The styles are inline because many email clients ignore the others.
function createActivationEmail(username: string, language: Language, activationLink: string) {
  const texts = TEXTS[language]
  const greeting = texts.greeting(username)

  return {
    subject: texts.subject,
    text: [
      greeting,
      texts.welcome,
      texts.activate,
      `${texts.button}: ${activationLink}`,
      texts.ignore,
      'Galactic Commander'
    ].join('\n\n'),
    html: `<!DOCTYPE html>
<html lang="${texts.htmlLanguage}">
  <body style="margin: 0; padding: 24px; background-color: #f2f4f7; font-family: Arial, sans-serif; color: #1f2933; line-height: 1.5;">
    <div style="max-width: 520px; margin: 0 auto; padding: 24px; background-color: #ffffff; border-radius: 8px;">
      <h1 style="margin-top: 0; font-size: 22px;">Galactic Commander</h1>
      <p>${greeting}</p>
      <p>${texts.welcome}</p>
      <p>${texts.activate}</p>
      <p style="margin: 24px 0; text-align: center;">
        <a href="${activationLink}" style="display: inline-block; padding: 12px 24px; background-color: #1565c0; color: #ffffff; text-decoration: none; border-radius: 4px; font-weight: bold;">${texts.button}</a>
      </p>
      <p style="font-size: 13px;">${texts.copyLink}<br><a href="${activationLink}" style="color: #1565c0; word-break: break-all;">${activationLink}</a></p>
      <p style="margin-bottom: 0; font-size: 13px; color: #616e7c;">${texts.ignore}</p>
    </div>
  </body>
</html>`
  }
}

export default createActivationEmail
