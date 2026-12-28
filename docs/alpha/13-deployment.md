# 13. Deployment and updates

How the game runs in a real server, for the friends of the alpha. The configuration is in the repository. The server is
not created yet.

## Decided

- One small server (AWS Lightsail, 1 GB of memory) with Docker Compose. It has a fixed price.
- The database is MongoDB Atlas, in the free M0 cluster. If it is slow, the next step is Flex.
- HTTPS and one domain. Only the ports 80 and 443 are public.
- Secrets and configuration in environment variables, never in the repository.
- The alpha is closed: only a list of emails can register.
- The data of the players is kept from the start of the alpha. Changes use the existing migrations. A mistake that
  damages the database cannot be undone.

## How it works

| File                            | What it does                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------- |
| `docker-compose.prod.yml`       | The services of the server. They restart by themselves and their logs are small   |
| `Caddyfile`                     | HTTPS certificates and routes: `/api/auth`, `/api/game` and the frontend          |
| `.env.production.example`       | The variables of the server. Without one of the required ones, nothing starts     |
| `.github/workflows/release.yml` | Builds the four images of a git tag and publishes them. The server only downloads |

- With `NODE_ENV=production`, the APIs reject a `JWT_SECRET` of less than 32 characters.
- `ALLOWED_EMAILS` is checked by the auth service before it creates the account. Somebody removed from the list keeps
  their account.
- The frontend and the APIs share the domain. The images do not depend on it.

## First installation

1. **Atlas.** Create an M0 cluster in the same AWS region as the server. Create a user with the role _Read and write to
   any database_. In _Network access_ allow only the IP of the server, never `0.0.0.0/0`.
2. **Server.** Create a Lightsail instance with Ubuntu and 1 GB. Give it a static IP. In its firewall leave the ports
   80, 443 and 22, and 22 only from your IP. If IPv6 is active, it has its own firewall: apply the same rules.
3. **Costs.** Create a budget alert in AWS, and activate MFA in the account.
4. **Domain.** Create an `A` record with the static IP. Caddy needs it to get the certificate.
5. **Docker** and 1 GB of swap, in the server:

   ```bash
   curl -fsSL https://get.docker.com | sudo sh
   ```

   ```bash
   sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile && echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   ```

6. **Images.** Publish a version from `main` and wait for the _Release Action_:

   ```bash
   git tag v0.0.1 && git push origin v0.0.1
   ```

   The first time, the four packages are private. Make them public in the settings of each package in GitHub, or log in
   to `ghcr.io` in the server.

7. **Configuration.** Copy `docker-compose.prod.yml`, `Caddyfile` and `.env.production.example` to a folder of the
   server, the last one as `.env`. Complete it and protect it:

   ```bash
   chmod 600 .env
   ```

8. **Start:**

   ```bash
   sudo docker compose -f docker-compose.prod.yml up -d
   ```

   The engine creates the universe the first time. Check that the services are up and look for errors:

   ```bash
   sudo docker compose -f docker-compose.prod.yml ps
   ```

   ```bash
   sudo docker compose -f docker-compose.prod.yml logs game-engine
   ```

To invite somebody, add the email to `ALLOWED_EMAILS` and run the command of step 8 again. It only restarts the
services whose configuration changed.

## Update

Changing content does **not** require deleting the database: the engine runs the new migrations when it starts. It also
stores the tasks and the last processed second, so after a stop of some minutes it processes the pending ones in order.
Fleets arrive and builds finish at their planned second.

1. Test the migrations in local, with a database that has players. How to write them is in the
   [development guide](../development.md#migrations).
2. Publish the new tag, as in step 6. Tell the players.
3. In the server, change `VERSION` in `.env`, and `docker-compose.prod.yml` and `Caddyfile` if they changed. Download
   the images before stopping:

   ```bash
   sudo docker compose -f docker-compose.prod.yml pull
   ```

4. Stop everything, so nobody writes during the migration, and start it:

   ```bash
   sudo docker compose -f docker-compose.prod.yml down
   ```

   ```bash
   sudo docker compose -f docker-compose.prod.yml up -d
   ```

5. Check the logs and the [server status](11-engine-status.md).
6. Delete the old images from time to time. This keeps the running ones:

   ```bash
   sudo docker image prune -a
   ```

**Return to the previous version:** the same steps with the old `VERSION`. It only works if the migrations of the new one are
compatible with the old code. If not, fix the problem in a newer version.

## Limits

- M0 allows 100 operations per second and 10 GB of traffic each week. In a local test, the engine without work used
  about 4 operations per second, and each request of a player about 10.
- M0 stores 0.5 GB. A new universe uses 2 MB.
- The three Node services used about 440 MB of memory with 20 players.

## Acceptance criteria

To check in the real server:

- [ ] The game works in its domain with HTTPS, and HTTP redirects to it.
- [ ] From another network, only the ports 80 and 443 answer. Atlas rejects other IPs.
- [ ] Requests from other origins are rejected, and the rate limits use the real IP of each player.
- [ ] Somebody who is not in the list cannot register.
- [ ] Registration and activation work with a real email
      ([checks](10-session-and-registration.md#activation-emails)).
- [ ] After recreating every container and restarting the server, the data is there and the game continues.
- [ ] An update with a real migration was rehearsed.

## Tests

Automatic: registration with an email inside and outside the list, and rejection of a weak secret in production. The
rest is a rehearsal by hand.
