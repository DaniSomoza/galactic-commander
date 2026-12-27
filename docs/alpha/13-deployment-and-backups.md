# 13. Deployment, updates and backups

The repository can only run the game locally. The alpha needs a server that friends can reach and whose data survives
updates and mistakes.

## Decided

- Production configuration separate from the local one.
- HTTPS. MongoDB is not reachable from the internet and runs as a replica set.
- Secrets and configuration in environment variables, never in the repository.
- Registration is controlled: the alpha is closed.
- Automatic backups, with a retention policy and a **tested** restore.
- The data of the players is kept from the start of the alpha. Changes use the existing migrations.

## Today

- Each service has a Dockerfile. `docker-compose.yml` is for local use: it publishes the port of MongoDB, has no
  restart policy, and `.env.example` has a weak `JWT_SECRET` and database password.
- MongoDB is already a replica set with authentication, on a named volume. The data survives `up --build`.
- There is no HTTPS, domain, backup or deployment configuration.
- `VITE_*` variables are fixed when the frontend is **built**. A new domain needs a new build.
- `FRONTEND_ORIGIN` controls CORS. Its first value is also used in the activation link.
- `TRUST_PROXY` must be `true` behind a proxy and only there. If not, the rate limits see all the players as one.
- Anybody can register.
- The engine image runs `migrate` before it starts. If a migration fails, the engine does not start.

## Proposal

### Production

- `docker-compose.prod.yml` with a reverse proxy that gets the certificates (e.g. Caddy). Only the ports 80 and 443
  are public. Services restart by themselves.
- A production example of the environment file, without values, and a check that rejects the secrets of
  `.env.example`.
- The same version for all the services, as the API and the engine share code.

### Closed registration

See the open decisions. The check belongs to the auth service. The frontend only shows the message.

### Backups

- `mongodump --oplog` of the whole server, with accounts and game in the same consistent copy.
- Stored **out of the server**, encrypted, as it has emails and password hashes.
- Restore in an empty database, start the engine and check: number of players and planets, last processed second,
  a login and that the pending tasks run.
- The engine continues from the second of the copy and processes what was pending. Everything that players did after
  the copy is lost.

### Update with migrations

The migrations already work and changing content does **not** require deleting the database:

- The engine stores the tasks and the last processed second. If it is stopped for some minutes, it processes the pending
  ones in order when it returns. Fleets arrive and builds finish at their planned second.
- Doing it at night with no activity is more comfortable, but it is not needed to keep the data right.

Procedure:

1. Rehearse the migration with a restored copy of the last backup.
2. Tell the players. Stop the APIs and then the engine, so nobody writes during the migration.
3. Make a backup.
4. Start the engine with the new version. It runs the migrations.
5. Check the logs and the [server status](11-engine-status.md). Start the APIs and the frontend.

How to write a migration is in the [development guide](../development.md#migrations).

### Rollback

- **Without migrations**, or if they are compatible with the previous version: start the previous images.
- **With an incompatible migration:** stop everything, restore the backup of step 3 and start the previous images. What
  happened since then is lost, so decide it soon.
- Keep the images of the last versions, with a tag for each one.

## Acceptance criteria

- [ ] The game works in its domain with HTTPS, and HTTP redirects to it.
- [ ] From another network, only the ports 80 and 443 answer. MongoDB does not.
- [ ] Requests from other origins are rejected, and the rate limits use the real IP of each player.
- [ ] Somebody without permission cannot register.
- [ ] Registration and activation work with a real email
      ([checks](10-session-and-registration.md#activation-emails)).
- [ ] After recreating every container and restarting the server, the data is there and the game continues.
- [ ] Automatic backups run, old ones are deleted and a failed backup is noticed.
- [ ] A restore was done from start to end following only the document, and its duration is written.
- [ ] An update with a real migration and a rollback were rehearsed with a copy.

## Tests

Automatic: registration with and without permission, with an invalid or used one, and rejection of weak secrets.
The rest is a rehearsal by hand, with its date and result written here.

## Open decisions

1. Where is it hosted: own server with Docker Compose, or Coolify, which the [roadmap](../roadmap.md#infrastructure)
   mentions? Which domain? _Recommendation: the simplest one that the owner already manages._
2. How is the registration controlled? _Recommendation: a list of allowed emails in the configuration. It needs
   no new screens. Invitation codes are the alternative._
3. How often are the backups and where do they go? _Recommendation: every 6 hours and before each update; keep 7 days,
   and one per week for the whole alpha._
4. How much progress can be lost in a disaster? It decides the previous answer.
5. Will there be a test environment? _Recommendation: not a permanent one. Rehearse with a copy in local._
