# 13. Deployment and updates

The alpha needs a server that friends can reach and whose data survives updates and mistakes.

The configuration of production is ready, and the guide to install, update and manage it is
[docs/deployment.md](../deployment.md). **Nothing is deployed yet.**

## Decided

- One OVH VPS (4 vCores, 8 GB of RAM) with Docker Compose. Nothing depends on OVH.
- Domain `galactic-commander.com`, with the DNS in Cloudflare and its proxy disabled.
- MongoDB in the same server, as a replica set with one member. It is not reachable from the internet.
- HTTPS with Caddy, which also serves the frontend.
- Production configuration separate from the local one. The secrets are only in the server.
- GitHub Actions builds the images of each version. The owner installs them by hand with one command.
- The migrations are a step of each release, with the APIs and the engine stopped.
- The game opens when the engine has recovered the pending time. If a release fails, it stays closed.
- There is no permanent test environment. The rehearsals are in local.
- The registration is open. A player can have several accounts, each one with its email, which makes the tests easier.
- The data of the players is kept from the start of the alpha. Changes use the existing migrations.

## Today

The configuration is in the [deployment guide](../deployment.md#how-it-works).

## Pending

### First installation

The steps are in the [guide](../deployment.md), with the
[list of checks](../deployment.md#pending-in-the-real-server) that need the real server.

## Acceptance criteria

- [ ] The game works in its domain with HTTPS, and HTTP redirects to it.
- [ ] From another network, only the ports 80 and 443 answer, and 22 for the owner. MongoDB does not.
- [ ] Requests from other origins are rejected, and the rate limits use the real IP of each player.
- [ ] Registration and activation work with a real email
      ([checks](10-session-and-registration.md#activation-emails)).
- [ ] After recreating every container and restarting the server, the data is there and the game continues.
- [x] An update with a migration was [rehearsed in local](../deployment.md#rehearsal), also one that fails.

All but the real email passed in local. They are done when they pass in the real server.

## Tests

Automatic: the healthchecks, the rejection of weak secrets, the errors of the release script and the [smoke test](../deployment.md#test-it-in-your-computer) of
each version.
