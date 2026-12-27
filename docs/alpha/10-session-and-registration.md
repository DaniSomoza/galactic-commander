# 10. Session, registration and login

A player who reloaded the page was sent to the create player page. It was the first thing
a tester would see, so it blocked the alpha.

Implemented. Only the checks in the deployed server are pending: they are part of
[the deployment](13-deployment-and-backups.md).

## Decided

- Reloading any page keeps the session and the player.
- An API error never sends the player to the create player page. Only the confirmed absence of a player does.
- Registration, email activation, login and expired sessions work from start to end in the deployed server.
- Better looking error messages can be done during the alpha.

## How it works

- `Api.ts` reads the stored token when it is created. `AuthorizationContext` changes the token of the API client and its state
  together, never in an effect. So the first requests of a reloaded page have their token.
- `usePlayerStatus` decides what to do when the player is loaded:

  | Answer                            | What happens                                                              |
  | --------------------------------- | ------------------------------------------------------------------------- |
  | 200                               | The game                                                                  |
  | 404 with the error of the player  | Create player page                                                        |
  | 401 of any request                | `Api.ts` closes the session and login explains it                         |
  | Any other error, or no connection | Stay in the page, show an error and try again every 5 seconds, or at once |

- `GET /user` with 403 or 404 also closes the session: the user is banned, not activated or deleted.
- A 401 of a request sent with an older token does not close the current session.
- The create player page needs a session, leaves when the player exists and waits if it was already ordered.
- `utils/apiErrors.ts` translates the errors of login, registration and activation.
- The email server is configured with `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_FROM`, `EMAIL_USERNAME` and `EMAIL_PASSWORD`.
  The activation link uses the first origin of `FRONTEND_ORIGIN`.

## Limits

- Sessions last 7 days (`JWT_EXPIRATION_TIME`), without refresh. After login the player starts in the dashboard.
- If the email cannot be sent, the error is only logged. The owner activates the account by hand, with the command of the
  [development guide](../development.md#setup).
- The registration tells if an email or a username is taken. The attempts are limited by IP.

## Acceptance criteria

- [x] Reload in `/`, `/tasks` and any other page keeps the player and the page.
- [x] With the game API stopped, the page shows an error. It recovers when the API returns.
- [x] With an expired or invalid token, the player goes to login, without loops.
- [x] A user without player goes to the create player page. A user with player cannot stay there.
- [ ] A new user registers, receives the email, activates the account, logs in and creates a player **in the
      deployed server**, with a real inbox (also check the spam folder).
- [x] Wrong password, inactive account, repeated email or username and used activation link say what happens.
      A wrong password and an unknown email give the same message.

## Tests

Frontend (`session.test.tsx`, `createPlayer.test.tsx`): the whole application after a reload, each row of the table,
expired session, banned user, and errors of login, registration and activation. Auth: expired token, activation without code, repeated
activation and user, and configuration of the email. The pending criterion is a check by hand.

## Open decisions

1. Which email provider will the alpha use? _Recommendation: any SMTP provider with its own sender. Gmail with an
   app password is enough for a few friends._
2. What if the activation email is lost? _Recommendation: for the alpha the owner activates the account by hand,
   with a documented command. A button to send it again can wait._
3. What if a player forgets the password? _Recommendation: the owner solves it by hand during the alpha._
