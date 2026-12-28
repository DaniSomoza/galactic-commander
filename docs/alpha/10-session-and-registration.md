# 10. Session, registration and login

A player who reloaded the page was sent to the create player page. It was the first thing
a tester would see, so it blocked the alpha.

Implemented. Only the checks in the deployed server are pending: they are part of
[the deployment](13-deployment.md).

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

- `GET /user` closes the session only with the errors `user banned`, `user not activated` (403) and `user not found` (404)
  of our API. Any other error is temporary, also a 403 or 404 of the proxy: it keeps the session and tries again every 5
  seconds. The game can be used meanwhile, so nothing is shown.
- An answer only changes the session that asked for it. After a logout or another login, the old ones are ignored.
- The create player page needs a session and follows the order until it ends. The error `player not found` has the
  `taskId` of the pending order of the user, or of the last failed one, so it also works after a reload:

  | The server says                                 | What happens                                 |
  | ----------------------------------------------- | -------------------------------------------- |
  | The player exists                               | The game                                     |
  | No player and no order                          | The form                                     |
  | A pending order                                 | Waits until it ends                          |
  | The last order failed                           | An error, and the form to order it again     |
  | The new order is rejected or its answer is lost | Loads the player again, and one of the above |
  | No connection                                   | Tries again, without losing the order        |

- `utils/apiErrors.ts` translates the errors of login, registration and activation.
- The player chooses Spanish or English in the registration form, which starts with the language of the page. It is stored
  in the account (`language`), and the activation email (`lib/createActivationEmail.ts`) is written in it.
- After the login or the activation, a browser without a chosen language uses the one of the account. The language button
  of the header changes only that browser.
- The email server is configured with `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_FROM`, `EMAIL_USERNAME` and `EMAIL_PASSWORD`.
  The activation link uses the first origin of `FRONTEND_ORIGIN`.

## Limits

- Accounts created before the language existed are not valid any more. The alpha has not started, so reset the local
  database.
- Sessions last 7 days (`JWT_EXPIRATION_TIME`), without refresh. After login the player starts in the dashboard.
- If the email cannot be sent, the error is only logged. The owner [activates the account by hand](#activation-emails).
- The registration tells if an email is not invited (`ALLOWED_EMAILS`), and if an email or a username is taken. The attempts are limited by IP.

## Activation emails

**Before a release**, with the real configuration:

1. Register an account with a real inbox, better in more than one provider.
2. The log of the auth service says `Activation email sent. User: <username>`. It means that the email server accepted
   it, not that it arrived.
3. The email arrives, not in the spam folder, its sender is `EMAIL_FROM` and its language is the chosen one.
4. The link opens the domain of the game with HTTPS, and activates the account.
5. Delete the test account, or use it for the owner.

**Find a failure.** The log never has the email, the code or the link:

```bash
docker-compose logs auth-microservice | grep "Activation email NOT sent"
```

| Error                                 | Usual reason                                                |
| ------------------------------------- | ----------------------------------------------------------- |
| `EAUTH`                               | Wrong `EMAIL_USERNAME` or `EMAIL_PASSWORD`                  |
| `ESOCKET`, `ECONNECTION`, `ETIMEDOUT` | Wrong `EMAIL_HOST` or `EMAIL_PORT`, or the server is down   |
| `EDNS`                                | `EMAIL_HOST` does not exist                                 |
| `EENVELOPE`                           | The server rejects the sender (`EMAIL_FROM`) or the address |

**Activate an account by hand.** Emails can also get lost after they are sent, so start from what the player says:

1. Check that the person is who they say, by the channel used to invite them. Ask for the username and the email.
2. See the account, without its password and code. It must have the same email and `isActivated: false`:

   ```bash
   docker-compose exec mongo mongosh -u user -p --authenticationDatabase admin auth --eval 'db.users.find({ username: "player1" }, { _id: 0, username: 1, email: 1, isActivated: 1, isBanned: 1 })'
   ```

3. Activate only that account. `modifiedCount` must be 1:

   ```bash
   docker-compose exec mongo mongosh -u user -p --authenticationDatabase admin auth --eval 'db.users.updateOne({ username: "player1", email: "player1@example.com", isActivated: false }, { $set: { isActivated: true } })'
   ```

   In the real server the database is in Atlas: find and edit the same document in _Browse collections_, database `auth`.

4. Tell the player to log in. Never send activation codes or passwords.

If the email is wrong, nobody can prove that it is theirs. Delete the account that is not active, so the player registers again.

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
expired session, banned user, temporary errors of each service, old answers after a change of session, each row of the
order of a player, and errors of login, registration and activation. API: order of the user without player. Engine: two
orders create one player. Auth: expired token, activation without code, repeated
activation and user, and configuration, language and log of the email. The pending criterion is a check by hand.

## Open decisions

1. Which email provider will the alpha use? _Recommendation: any SMTP provider with its own sender. Gmail with an
   app password is enough for a few friends._
2. What if the activation email is lost? _Recommendation: for the alpha the owner activates the account by hand,
   with a documented command. A button to send it again can wait._
3. What if a player forgets the password? _Recommendation: the owner solves it by hand during the alpha._
