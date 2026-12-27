# 10. Session, registration and login

Today a player who reloads the page is sent to the create player page. It is the first thing
a tester would see, so it blocks the alpha.

## Decided

- Reloading any page keeps the session and the player.
- An API error never sends the player to the create player page. Only the confirmed absence of a player does.
- Registration, email activation, login and expired sessions work from start to end in the deployed server.
- Better looking error messages can be done during the alpha.

## Today

- `AuthorizationProvider` sets the token of the API client in an effect. The effects of its children run
  before, so the first requests after a reload have no token and get a 401.
- `GamePage` navigates to the create player page after **any** error of `loadPlayer`: a 401, a 500 or a lost
  connection.
- `loadUser` has no error handling. With an expired token the player stays in the game with every request failing.
- The create player page does not check if the player already exists.
- Login and register pages show nothing when the API returns an error, and their texts are not translated.
- Sessions last 7 days (`JWT_EXPIRATION_TIME`), without refresh.
- The email uses `smtp.gmail.com:587`, fixed in `lib/email.ts`. If it fails, the error is only logged: the user
  exists, has no email and cannot ask for another one.
- The activation link uses the first origin of `FRONTEND_ORIGIN`.

## Proposal

- Set the token of the API client before the first request: when the client is created and at the same time as
  the state changes on login and logout.
- Decide by status code when the player is loaded:

  | Answer                          | What happens                                  |
  | ------------------------------- | --------------------------------------------- |
  | 200                             | The game                                      |
  | 404 of the player               | Create player page                            |
  | 401, or 403 of the user         | Close the session and go to login             |
  | Anything else, or no connection | Stay in the page, show an error and try again |

- Treat a 401 of any other request in the same way, in a single place (`Api.ts`).
- Move host, port and sender of the email to environment variables.
- Show at least one plain, translated message for each failure of login and registration. Its design
  can wait.

## Acceptance criteria

- [ ] Reload in `/`, `/tasks` and any other page keeps the player and the page.
- [ ] With the game API stopped, the page shows an error. It recovers when the API returns.
- [ ] With an expired or invalid token, the player goes to login, without loops.
- [ ] A user without player goes to the create player page. A user with player cannot stay there.
- [ ] A new user registers, receives the email, activates the account, logs in and creates a player **in the
      deployed server**, with a real inbox (also check the spam folder).
- [ ] Wrong password, inactive account, repeated email or username and used activation link say what happens.
      A wrong password and an unknown email give the same message.

## Tests

Frontend: reload with token, each row of the table, network error and expired session. Auth: expired
token, repeated activation, repeated user and failure of the email. End to end, by hand: the last two criteria.

## Open decisions

1. Which email provider will the alpha use? _Recommendation: any SMTP provider with its own sender. Gmail with an
   app password is enough for a few friends._
2. What if the activation email is lost? _Recommendation: for the alpha the owner activates the account by hand,
   with a documented command. A button to send it again can wait._
3. What if a player forgets the password? _Recommendation: the owner solves it by hand during the alpha._
