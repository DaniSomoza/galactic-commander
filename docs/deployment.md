# Deployment

How to install, update and manage the game in one Linux server, from the purchase of the server. The examples use an
OVH VPS and the domain `galactic-commander.com`, but nothing in the code depends on them.

**Status:** the configuration was tested with Docker in a development computer. It has not been installed in the real
server yet. See [what is pending](#pending-in-the-real-server).

> [!WARNING]
> Anybody can register. The alpha is closed, so the restricted registration is a **requirement before opening the game to
> the internet**, also for the first test with players. It is another pull request, see
> [the plan](alpha/13-deployment.md#closed-registration). Not sharing the address protects nothing: the certificates are
> public, and robots find new domains in minutes. To rehearse in the server before that, see
> [limit the access](#limit-the-access-during-a-rehearsal).

1. [Contract the server](#1-contract-the-server)
2. [First access](#2-first-access)
3. [Firewall](#3-firewall)
4. [Install Docker](#4-install-docker)
5. [Domain in Cloudflare](#5-domain-in-cloudflare)
6. [Configuration and secrets](#6-configuration-and-secrets)
7. [First installation](#7-first-installation)
8. [Daily administration](#8-daily-administration)

Then: [publish a version](#publish-a-version), [update](#update), [rollback](#rollback),
[a failed release](#a-failed-release), [an interrupted release](#an-interrupted-release) and [problems](#problems).

## How it works

```mermaid
flowchart TD
    A[Browser] -->|HTTPS| B[web: Caddy + frontend]
    subgraph VPS
        B -->|/api/auth/*| C[auth-microservice]
        B -->|/api/game/*| D[game-api-microservice]
        C --> E[(mongo)]
        D --> E
        F[game-engine] --> E
        M[migrations: only in a release] -.-> E
    end
    C --> G[SMTP provider]
```

| File                                                                | What it does                                                         |
| ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [`Dockerfile.prod`](../Dockerfile.prod)                             | Builds the two images: `backend` (three services) and `web`          |
| [`docker-compose.prod.yml`](../docker-compose.prod.yml)             | The containers, networks, volumes, limits and healthchecks           |
| [`deploy/Caddyfile`](../deploy/Caddyfile)                           | HTTPS, routes to the APIs, cache and security headers                |
| [`deploy/production.env.example`](../deploy/production.env.example) | Template of the private configuration, with each variable explained  |
| [`deploy/mongo-init.js`](../deploy/mongo-init.js)                   | Starts the replica set and creates the users of MongoDB              |
| [`deploy/release.sh`](../deploy/release.sh)                         | Installs or updates a version in the right order                     |
| [`deploy/compose.sh`](../deploy/compose.sh)                         | Docker Compose with the production configuration, for the daily work |
| [`deploy/bundle.sh`](../deploy/bundle.sh)                           | Creates the file that the server downloads                           |
| [`deploy/smoke-test.sh`](../deploy/smoke-test.sh)                   | Installs the images with false secrets and checks them               |
| [`deploy/release.test.sh`](../deploy/release.test.sh)               | Checks what `release.sh` leaves running after each error             |
| [`release.yml`](../.github/workflows/release.yml)                   | GitHub Actions: checks, builds, tests and publishes a version        |

GitHub builds the images and the server only downloads them. The server has no source code, Node.js or Yarn:

```
/etc/galactic/production.env     secrets. They stay between versions
/opt/galactic/releases/v0.0.1/   files of each version
/opt/galactic/current/           files of the installed version, for the daily commands. It says what is installed
/opt/galactic/history.log        what was installed, and when. Only information
```

### Decisions

- **One backend image.** The API uses the compiled code of the engine and of auth, so the three services always have the
  same version. Each container only changes the command.
- **The configuration only comes from the two files.** `release.env` decides the images, and `production.env` the rest.
  `compose.sh` ignores the variables with the same names in your session, which Docker Compose would prefer.
- **Images by digest.** `release.env` has the digests, not the tags. A version never changes after it is published.
- **Migrations are a step of the release.** In local, the engine still runs them when it starts. In production they run once,
  with the APIs and the engine stopped, and a failure stops the release.
- **The data volumes are external.** Docker Compose cannot create or delete them. A change of folder or of name cannot
  start the game with an empty database, and `down -v` does not delete the data.
- **One password in one place.** The connections of MongoDB, `FRONTEND_ORIGIN` and `TRUST_PROXY` are made in
  `docker-compose.prod.yml`, so they cannot contradict the configuration.
- **Two networks.** `proxy` has Caddy and the APIs. `database` has MongoDB and its clients, and no access to the internet.
- **No blue-green or automatic rollback.** The game stops for some seconds in each update. The engine then processes what
  was pending, in order and at its planned second.

## 1. Contract the server

In [OVHcloud](https://www.ovhcloud.com), choose the VPS with these characteristics:

- 4 vCores, 8 GB of RAM and 75 GB of SSD or NVMe disk;
- **Ubuntu Server 24.04 LTS**, without panels (no Plesk, no cPanel);
- a data center in Europe, preferably France;
- a public IPv4, which is included.

Check before paying:

- the price **with taxes** and the price of the **renewal**, not only the first month;
- that the traffic is included without a limit;
- that no paid extra is selected: snapshots, additional disk, Windows license, additional IP. They are not needed.

MongoDB 7 needs an x86-64 processor with AVX. OVH VPS are x86-64. It is checked in the next step.

## 2. First access

**In your computer**, create a key if you do not have one, and copy the public part:

```bash
ssh-keygen -t ed25519
```

```bash
cat ~/.ssh/id_ed25519.pub
```

Paste it as the SSH key when you order the VPS. OVH sends the IP and the user, which is `ubuntu`. If you did not add the key,
OVH sends a temporary password: enter with it and run `ssh-copy-id ubuntu@SERVER_IP` from your computer.

```bash
ssh ubuntu@SERVER_IP
```

The user `ubuntu` already is an administrator with `sudo`, so another one is not needed. **In the server**, check the
processor. It must print `avx`:

```bash
grep -o -m1 -w avx /proc/cpuinfo
```

Update the system and restart it:

```bash
sudo apt-get update && sudo apt-get upgrade -y && sudo reboot
```

Check the clock. It must say `System clock synchronized: yes`. The engine depends on the time of the server:

```bash
timedatectl
```

Security updates install themselves (`unattended-upgrades` is active by default in Ubuntu):

```bash
systemctl is-enabled unattended-upgrades
```

### Only keys in SSH

**Do not close this session until the end.** Create the configuration:

```bash
sudo tee /etc/ssh/sshd_config.d/00-galactic.conf << 'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
```

```bash
sudo sshd -t && sudo systemctl restart ssh
```

Open **another terminal** and connect again. Only if it works, close the first one. If it does not work, delete the file
from the first session and restart `ssh`. The last resort is the KVM console of the OVH panel.

## 3. Firewall

Only three ports are open: 22 (SSH), 80 and 443 (Caddy).

### In the server

```bash
sudo ufw default deny incoming && sudo ufw default allow outgoing
```

```bash
sudo ufw limit OpenSSH && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
```

```bash
sudo ufw enable
```

If your home has a fixed IP, SSH can be only for it: `sudo ufw allow from YOUR_IP to any port 22 proto tcp`, and then
`sudo ufw delete limit OpenSSH`. With a dynamic IP you could be locked out.

**Docker ignores UFW.** A port that a container publishes is open, also if UFW denies it. The protection is
that `docker-compose.prod.yml` only publishes 80 and 443. Never add `ports` to other services.

### In OVH

The **Edge Network Firewall** of the panel is a second layer, before the traffic arrives to the server. It is optional.
It has no memory of the connections, so it also needs the answers to the server. Create these rules for the IPv4 and
then enable it:

| Priority | Action | Protocol | Port            | Why                                           |
| -------- | ------ | -------- | --------------- | --------------------------------------------- |
| 0        | Permit | TCP      | `established`   | answers to the server (images, emails, HTTPS) |
| 1        | Permit | TCP      | destination 22  | SSH                                           |
| 2        | Permit | TCP      | destination 80  | HTTP, also needed for the certificate         |
| 3        | Permit | TCP      | destination 443 | HTTPS                                         |
| 4        | Permit | UDP      | source 53       | answers of DNS                                |
| 5        | Permit | UDP      | source 123      | answers of the time servers                   |
| 6        | Permit | ICMP     |                 | ping and network errors                       |
| 19       | Refuse | IPv4     |                 | everything else                               |

After enabling it, check a new SSH session, `sudo apt-get update` and `timedatectl`. The
[OVH guide](https://docs.ovhcloud.com/en/guides/bare-metal-cloud/dedicated-servers/firewall-network) explains the
panel. It does not filter IPv6: UFW does.

### IPv6

The game is published only in IPv4. Docker would receive IPv6 connections through an internal proxy, and all those
players would share one IP and one limit of logins. IPv6 needs `enable_ipv6` in the network `proxy`, the port in `[::]` and a test of the
real IP. Until then, do not create an `AAAA` record.

## 4. Install Docker

From the [official repository](https://docs.docker.com/engine/install/ubuntu/), not the package of Ubuntu:

```bash
sudo apt-get install -y ca-certificates curl && sudo install -m 0755 -d /etc/apt/keyrings
```

```bash
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc && sudo chmod a+r /etc/apt/keyrings/docker.asc
```

```bash
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list
```

```bash
sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

Check the versions. Docker Engine must be 25 or later, and Docker Compose 2.24 or later:

```bash
sudo docker version --format '{{.Server.Version}}' && sudo docker compose version
```

Docker must start with the server:

```bash
sudo systemctl enable --now docker containerd
```

All the commands of this guide use `sudo`. Do not add your user to the group `docker`: it is the same as giving it the
password of `root`, without asking for it.

## 5. Domain in Cloudflare

If the domain was bought in Cloudflare, its DNS is already there. If not, add the site to Cloudflare (free plan)
and set in your registrar the two name servers that it shows.

In **DNS > Records**, create:

| Type | Name | Content         | Proxy status              |
| ---- | ---- | --------------- | ------------------------- |
| A    | `@`  | IPv4 of the VPS | **DNS only** (grey cloud) |

- `@` is `galactic-commander.com`. Delete other `A`, `AAAA` or `CNAME` records with the same name.
- No `AAAA`, see [IPv6](#ipv6). `www` is not configured.

Check it from your computer. It must print the IP of the server. It can take some minutes:

```bash
dig +short galactic-commander.com
```

Caddy asks Let's Encrypt for the certificate when it starts, and renews it. It needs the domain pointing to the
server and the ports 80 and 443 open. **Do not start the game before the DNS works**: after several failures Let's Encrypt makes you wait.

### If the proxy of Cloudflare is enabled in the future

Do not only change the cloud to orange. All the players would arrive with the IPs of Cloudflare and would share the
limits of login. It needs, in the same change:

1. SSL/TLS mode **Full (strict)**. With _Flexible_ the page enters an endless redirection.
2. In the `Caddyfile`, `trusted_proxies` with the [ranges of Cloudflare](https://www.cloudflare.com/ips/) and
   `client_ip_headers CF-Connecting-IP`. Also `header_up X-Forwarded-For {client_ip}` in the two `reverse_proxy`:
   the auth service trusts the first IP of that header, which the client could forge.
3. The ports 80 and 443 of the firewall only for those ranges, so nobody avoids the proxy.
4. The test of the [real IP](#pending-in-the-real-server) again.

## 6. Configuration and secrets

### Emails

The game needs an SMTP provider for the activation emails. Choose any with a free plan for a few emails, and
**check its limits**. Then:

1. Verify the domain `galactic-commander.com` in the provider. It gives some DNS records: create them in Cloudflare with
   **DNS only**.
   - **SPF** (`TXT`): who can send emails of the domain. There can be only one SPF record for each name.
   - **DKIM** (`TXT` or `CNAME`): the signature of the emails.
   - **DMARC** (`TXT` in `_dmarc`): start with `v=DMARC1; p=none`.
2. Create a user and password for SMTP.

Use the port 587 (STARTTLS) or 465 (TLS). OVH can block the port 25, and this game does not need it. Check
from the server that the port of your provider is reachable:

```bash
timeout 5 bash -c '</dev/tcp/SMTP_HOST/587' && echo open || echo blocked
```

### Create the file

The folders:

```bash
sudo mkdir -p /etc/galactic /opt/galactic/releases && sudo chmod 700 /etc/galactic
```

Download the version that you are going to install. See [the versions](https://github.com/DaniSomoza/galactic-commander/releases):

```bash
VERSION=v0.0.1
```

```bash
curl -fL "https://github.com/DaniSomoza/galactic-commander/releases/download/$VERSION/galactic-$VERSION.tar.gz" | sudo tar -xz -C /opt/galactic/releases
```

Copy the template. Only `root` can read it:

```bash
sudo install -m 600 "/opt/galactic/releases/$VERSION/production.env.example" /etc/galactic/production.env
```

Generate **four different** secrets, one for each empty variable of `JWT_SECRET` and `*_PASSWORD` of MongoDB:

```bash
for i in 1 2 3 4; do openssl rand -hex 32; done
```

Fill the file. Each variable is explained in it:

```bash
sudo nano /etc/galactic/production.env
```

Save a copy of the file in your password manager. There is no other one.

| Variable                                                                     | Service                      | How to get it                   | After a change, recreate                   |
| ---------------------------------------------------------------------------- | ---------------------------- | ------------------------------- | ------------------------------------------ |
| `DOMAIN`                                                                     | web, auth, game API          | your domain, without `https://` | the three                                  |
| `JWT_SECRET`                                                                 | auth, game API               | `openssl rand -hex 32`          | both. It closes all the sessions           |
| `JWT_EXPIRATION_TIME`                                                        | auth                         | `7d`                            | auth                                       |
| `MONGO_INITDB_ROOT_PASSWORD`                                                 | mongo                        | `openssl rand -hex 32`          | see [below](#change-a-password-of-mongodb) |
| `AUTH_MONGO_PASSWORD`                                                        | auth                         | `openssl rand -hex 32`          | see [below](#change-a-password-of-mongodb) |
| `GAME_MONGO_PASSWORD`                                                        | game API, engine, migrations | `openssl rand -hex 32`          | see [below](#change-a-password-of-mongodb) |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_FROM`, `EMAIL_USERNAME`, `EMAIL_PASSWORD` | auth                         | SMTP provider                   | auth                                       |
| `ENGINE_LOG_LEVEL`                                                           | engine                       | `info`                          | engine                                     |

All of them are required. `release.sh` stops if one is missing or empty, or if a secret is shorter than 32 characters, like the ones
of the local environment. These values are fixed in `docker-compose.prod.yml`, because they are not a choice:

| Variable                         | Value                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| `FRONTEND_ORIGIN`                | `https://` + `DOMAIN`                                                                               |
| `TRUST_PROXY`                    | `true`: auth is only reachable through Caddy                                                        |
| `MONGO_INITDB_ROOT_USERNAME`     | `admin`                                                                                             |
| `MONGO_AUTH_DB`, `MONGO_GAME_DB` | `auth` and `game`. Another name would be an empty database                                          |
| `MONGO_URI`                      | One for each service: `mongodb://game_app:PASSWORD@mongo:27017/game?authSource=game&replicaSet=rs0` |

The passwords of MongoDB are inside a URI. That is why only letters, numbers, `-` and `_` are accepted: they do not need to be
encoded. In any other URI, encode the password first with
`node -p 'encodeURIComponent(process.argv[1])' 'PASSWORD'`.

## 7. First installation

**Wait for the version with the restricted registration.** With an earlier one, first
[limit the access](#limit-the-access-during-a-rehearsal).

Only this time, create the volumes of the database:

```bash
sudo docker volume create galactic_alpha_mongo_data && sudo docker volume create galactic_alpha_mongo_keyfile
```

If the images are private in GitHub, see [private images](#private-images). Then install:

```bash
sudo /opt/galactic/releases/v0.0.1/release.sh
```

It checks the configuration, downloads the images, creates the users of MongoDB and the universe, and starts the engine, the APIs
and the web. At the end all the services are `healthy`.

### Limit the access during a rehearsal

Only to install a version **without** the restricted registration. This rule closes the port 443 to everybody but you. Docker
does not use the rules of UFW, but it does use `DOCKER-USER`. **Before running `release.sh`**, with your public IP:

```bash
sudo iptables -I DOCKER-USER -i "$(ip route show default | awk '{print $5; exit}')" -p tcp --dport 443 ! -s YOUR_IP -j DROP
```

- The port 80 stays open. It only redirects to HTTPS, and Let's Encrypt uses it to check the domain. Let's Encrypt can also try the
  443 first, so the certificate can take some minutes more.
- Check it from another network, for example the mobile phone without Wi-Fi: the page does not load.
- **A restart of the server deletes the rule.** Before `sudo reboot`, stop the web, which then stays stopped. After it, add the
  rule again and start the web:

  ```bash
  sudo /opt/galactic/current/compose.sh stop web
  ```

  ```bash
  sudo /opt/galactic/current/compose.sh start web
  ```

- At the end of the rehearsal, **stop the web**. When a version with the restricted registration is installed, delete the rule: the same command
  with `-D` instead of `-I`.

### Check it

1. Open <https://galactic-commander.com>. The browser shows a valid certificate, and `http://` redirects to `https://`.
2. From your computer, only 22, 80 and 443 are open:

   ```bash
   nmap -Pn -p 22,80,443,2019,3000,8080,27017 galactic-commander.com
   ```

3. Register with a **real email**. The email arrives (check the spam folder), its link starts with
   `https://galactic-commander.com` and it activates the account. If not, see [problems](#problems).
4. Choose a race and start a research. **Server status** in the menu is green.
5. Restart the server with `sudo reboot`. In a few minutes the game returns by itself, with the research. In a rehearsal with
   limited access, stop the web before.
6. With the restricted registration, an email that is not allowed cannot register. Only then, share the address.

## 8. Daily administration

`compose.sh` is `docker compose` with the files of the installed version. The services are `web`, `auth-microservice`,
`game-api-microservice`, `game-engine` and `mongo`.

| What                     | Command                                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------- |
| State of the services    | `sudo /opt/galactic/current/compose.sh ps`                                                            |
| Logs of a service        | `sudo /opt/galactic/current/compose.sh logs --tail 200 auth-microservice`                             |
| Logs of the engine, live | `sudo /opt/galactic/current/compose.sh logs --follow game-engine`                                     |
| CPU and memory           | `sudo docker stats --no-stream`                                                                       |
| Free disk                | `df -h /` and `sudo docker system df`                                                                 |
| Restart a service        | `sudo /opt/galactic/current/compose.sh restart game-api-microservice`                                 |
| Stop and start the game  | `... stop web` and `... start web`. The engine continues                                              |
| Installed version        | `cat /opt/galactic/current/release.env`                                                               |
| Previous versions        | `cat /opt/galactic/history.log` and `ls /opt/galactic/releases`                                       |
| State of the migrations  | `... run --rm --no-deps migrations node ../../node_modules/migrate-mongo/bin/migrate-mongo.js status` |

The state of the engine is also in the page **Server status** of the game. The
[architecture](architecture.md#diagnosing-engine-incidents) explains its logs.

**A `healthy` engine is not always up to date.** It is `healthy` while it works, also if it is recovering old seconds. The
page shows its delay, and this command too. `release.sh` waits for it before opening the game:

```bash
sudo /opt/galactic/current/compose.sh exec game-engine node packages/game-engine/dist/healthcheck.js ready
```

After a restart of the server there is no such wait: the players can enter while the engine recovers the last minutes.

Docker does **not** restart a container because it is `unhealthy`, only when its process ends. If a service is `unhealthy`, read its logs first.
An `unhealthy` engine usually means a task that fails without end:
[how to solve it](alpha/14-server-maintenance.md#by-hand-during-001).

### MongoDB

Open a console as administrator. Be careful, it can change everything:

```bash
sudo /opt/galactic/current/compose.sh exec mongo sh -c 'mongosh admin --username admin --password "$MONGO_INITDB_ROOT_PASSWORD"'
```

Inside it, `rs.status().members[0].stateStr` must be `PRIMARY`, and `db.getSiblingDB('game').stats(1024 * 1024)` shows the
size in MB.

### Change a variable

Edit `/etc/galactic/production.env` and recreate the services that use it (see [the table](#create-the-file)). `restart` is not enough: it keeps the old values.

```bash
sudo /opt/galactic/current/compose.sh up --detach --no-deps --wait auth-microservice
```

### Change a password of MongoDB

The variables only create the users the first time. Changing the file does **not** change the database. First change it in
the console of MongoDB, which asks for the new password:

```js
db.getSiblingDB('game').changeUserPassword('game_app', passwordPrompt())
```

| Variable                     | User                 | Services to recreate                |
| ---------------------------- | -------------------- | ----------------------------------- |
| `GAME_MONGO_PASSWORD`        | `game_app` in `game` | `game-api-microservice game-engine` |
| `AUTH_MONGO_PASSWORD`        | `auth_app` in `auth` | `auth-microservice`                 |
| `MONGO_INITDB_ROOT_PASSWORD` | `admin` in `admin`   | `mongo`                             |

Then write the same value in `production.env` and recreate the services.

### Free disk

The logs cannot fill the disk: Docker keeps 30 MB for each container. Old images do. List them:

```bash
sudo docker image ls --digests
```

Delete one by its `IMAGE ID`. Docker refuses to delete an image in use. Keep the installed version and the previous one:

```bash
sudo docker image rm IMAGE_ID
```

> [!CAUTION]
> **Never** use `docker system prune`, `docker volume prune` or `docker volume rm` in this server. The data of the
> players is in the volumes `galactic_alpha_mongo_data` and `galactic_alpha_mongo_keyfile`, and **there are no
> backups**.

### Limits of memory

| Service  | Limit  | Notes                                                              |
| -------- | ------ | ------------------------------------------------------------------ |
| mongo    | 3 GB   | cache of 1 GB. The rest is for connections, sorts and aggregations |
| engine   | 1.5 GB | Node.js uses up to 864 MB for its objects, about half of the limit |
| game API | 768 MB | up to 432 MB                                                       |
| auth     | 512 MB | up to 259 MB                                                       |
| web      | 256 MB |                                                                    |

They add 6 GB of the 8 GB. There is no limit of CPU, so a large battle can use the four cores. If a container
is stopped for using too much memory, `sudo docker inspect --format '{{.State.OOMKilled}}' CONTAINER` says `true`.

## Publish a version

Only the owner does it, from an updated `main`:

```bash
git tag v0.0.1 && git push origin v0.0.1
```

The workflow **Release** runs the linter and the tests, builds the images, installs the game with them in a
temporary computer of GitHub, publishes them in GHCR and creates a GitHub release with `galactic-v0.0.1.tar.gz`. It only publishes
after a `push` of a tag like `v0.0.1` whose commit is in `main`. If the checks, the build or the installation fail, nothing is published.

- Never move or repeat a tag. If a version is wrong, publish the next one.
- To rehearse, run the workflow by hand in **Actions > Release > Run workflow**. It never publishes, also if you choose a tag.
- GitHub has no secret of the server and no access to it. The only credential is the temporary token of the workflow.

### If the publication fails in the middle

The publication has three steps: the backend image, the web image and the GitHub release. If one fails, the previous ones stay
published. **A version exists only if it has a GitHub release with its file.** Images without a release are harmless: no
server uses them.

1. See what there is in the [releases](https://github.com/DaniSomoza/galactic-commander/releases) and in the packages of the
   repository.
2. If the release does not exist, use **Re-run failed jobs** in the failed run. It publishes again the same images that were tested, which GitHub
   keeps for one day. After that, use **Re-run all jobs**, which builds them again.
3. If the release exists without its file, delete the release (not the tag) and do step 2.
4. If it cannot be repeated, publish the next version and delete the images that are left in _Package settings > Manage versions_.

### Private images

The first time, GHCR creates the two images as private. There are two options, for `galactic-commander-backend` and
`galactic-commander-web`:

- **Make them public** (recommended): _Package settings > Change visibility_. The repository is already public and the images have no secrets, so they
  show nothing new. The server needs no credential.
- **Keep them private**: create a _personal access token (classic)_ with only `read:packages` and an expiration date, and enter
  with it in the server. It asks for the token as the password:

  ```bash
  sudo docker login ghcr.io --username DaniSomoza
  ```

### Costs

- **GitHub Actions** is free for public repositories with the standard computers. In a private one, each version uses minutes of the
  plan.
- **GHCR** is free for public images. For private ones, check the
  [current conditions](https://docs.github.com/en/billing/concepts/product-billing/github-packages).
- There are no builds of images in pull requests or in `main`, only for a version.
- **Keep the last three versions** of each image and delete the older ones by hand in _Package settings > Manage versions_. Never delete the
  installed one or the previous one.

## Update

Download the version, as [the first time](#create-the-file), and run its script. **Tell the players before.**

```bash
VERSION=v0.0.2
```

```bash
curl -fL "https://github.com/DaniSomoza/galactic-commander/releases/download/$VERSION/galactic-$VERSION.tar.gz" | sudo tar -xz -C /opt/galactic/releases
```

```bash
sudo "/opt/galactic/releases/$VERSION/release.sh"
```

1. Checks the configuration, the free disk and that there is no other release or migration running. Downloads the images and checks the
   disk again. **Until here the game is still open**, and a failure changes nothing.
2. Stops the web, the APIs and the engine, in this order. Each one finishes its work: the engine has 120 seconds
   to end its cycle.
3. Runs the migrations with the new version.
4. Starts the engine and waits until its clock is at most 5 seconds behind, up to 10 minutes in
   total. It checks it every 5 seconds and shows the delay. A check that fails or takes more than 30 seconds is repeated.
5. Starts the APIs and then the web. Each step waits until the previous one is `healthy`.
6. Records the version in `current`: from here it is installed. Then it writes it in `history.log`. If only this fails, the game
   continues and there is a `WARNING`: check the free disk. A failed release is not in the history.

Run it inside `tmux`, which is in Ubuntu. If the connection is lost, the release continues, and `tmux attach` shows it again:

```bash
tmux
```

The accounts and the sessions stay. Fleets, researches and builds that ended during the update are processed at their planned
second.

### Only the frontend

For visual changes that work with the installed APIs. It does not touch the engine, the APIs or MongoDB:

```bash
sudo "/opt/galactic/releases/$VERSION/release.sh" web
```

It only changes the image. If the version also has changes in `docker-compose.prod.yml`, use the complete update.
The players get the new version when they load the page.

If it fails, the engine, the APIs and MongoDB continue, but the web can be down. Return to the installed one:

```bash
sudo /opt/galactic/current/compose.sh up --detach --no-deps --wait web
```

### Before a version with a migration

Rehearse it in local with a database that has players, twice, as the
[development guide](development.md#migrations) explains. In production **there is no backup**: a migration that destroys data
cannot be undone.

## Rollback

Run the script of the previous version. Its files are still in the server:

```bash
cat /opt/galactic/history.log
```

```bash
sudo /opt/galactic/releases/v0.0.1/release.sh
```

| The new version had...                             | Can you go back?                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------ |
| No migrations                                      | Yes                                                                |
| Migrations that the old code accepts (a new field) | Yes. The migration stays: nothing undoes it                        |
| Incompatible migrations (renamed or deleted data)  | **No.** Fix the problem in a new version. The old data may be lost |
| A newer version of MongoDB                         | **No**, if it changed the format of the files. Ask before          |

Each pull request with a migration must say if the previous version accepts it.

## A failed release

The script stops at the first error and says the step. If the game was already stopped, it also stops everything that it had
started: the web, the APIs and the engine. MongoDB continues, and nothing is deleted or undone. Then it shows the real state of the
containers. The game stays stopped, also if the server restarts.

If it says that a service cannot be stopped or is `still running`, stop it by hand before continuing:
`sudo /opt/galactic/releases/VERSION/compose.sh stop web auth-microservice game-api-microservice game-engine`.

| Failed step                                  | State                                     | What to do                                                                                      |
| -------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Check the configuration, download the images | Nothing has changed                       | Read the message, fix it and run it again                                                       |
| Prepare MongoDB                              | Game stopped, data not changed            | `... logs --tail 50 mongo`. Fix it and run it again, or run the previous version                |
| Run the migrations                           | Game stopped, **data maybe half changed** | See below                                                                                       |
| Wait until the engine recovers               | Game stopped, migrations done             | See below                                                                                       |
| Start the engine, the APIs or the web        | Game stopped, migrations done             | Read the logs of the service. Fix it, or [rollback](#rollback) if the migrations are compatible |
| Record the installed version                 | Game stopped, migrations done             | Usually the disk is full. Fix it and run it again                                               |

Use `/opt/galactic/releases/VERSION/compose.sh` to see the services of the failed version.

**The engine did not recover in 10 minutes.** Look at the delays that the script showed:

- `The engine does not answer`: read the logs of the engine and of MongoDB.
- They went down: there was too much work. What it processed is saved, so run the same `release.sh` again and it continues from there.
- They did not go down: a task fails without end. Read the logs of the engine, and see
  [how to solve it](alpha/14-server-maintenance.md#by-hand-during-001).

**A migration that failed** is not recorded, so it will run again. What it had already changed stays changed. Migrations must
be written to continue after a failure, so:

1. Do not start the game and do not touch the data by hand.
2. Read the error. If it was temporary (disk, a restart), run the same `release.sh` again.
3. If it is a mistake in the code, fix it in a new version. You can edit the migration only if it never finished in
   production.
4. Go back to the previous version only if you know that its code accepts what was changed.

**In the first installation** there are no players. If the seed failed in the middle, start with empty volumes. This
deletes everything:

```bash
sudo /opt/galactic/releases/v0.0.1/compose.sh down && sudo docker volume rm galactic_alpha_mongo_data galactic_alpha_mongo_keyfile
```

Create the volumes again and repeat [the installation](#7-first-installation).

## An interrupted release

| What happened                      | What the script does                                                                                  |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `Ctrl+C`, or a signal to stop it   | As in a failed release. `Ctrl+C` during a migration also stops the migration, **in the middle**       |
| The SSH connection is lost         | The current step ends, also a migration. Then the script fails and stops the game                     |
| `kill -9`, or the server turns off | Nothing: it cannot. **You must check everything.** With `kill -9`, a migration can continue by itself |

In the three cases, enter again and follow these steps in order:

1. Is `release.sh` still working? If it prints something, wait and repeat:

   ```bash
   pgrep -af release.sh
   ```

2. Is there a migration running? `compose.sh ps` does not show it. If it prints something, **do not stop it**: wait and
   repeat. `sudo docker logs --follow NAME` shows its progress. Docker deletes that container and its logs when it ends.
   `release.sh` refuses to start while there is one:

   ```bash
   sudo docker ps --filter label=com.docker.compose.service=migrations
   ```

3. Stop the services that are left. After turning off the server, some can have started again:

   ```bash
   sudo /opt/galactic/releases/VERSION/compose.sh stop web auth-microservice game-api-microservice game-engine
   ```

4. Which migrations ended? With MongoDB running, this list has the date of each one, or `PENDING`:

   ```bash
   sudo /opt/galactic/releases/VERSION/compose.sh up --detach --wait mongo
   ```

   ```bash
   sudo /opt/galactic/releases/VERSION/compose.sh run --rm --no-deps migrations node ../../node_modules/migrate-mongo/bin/migrate-mongo.js status
   ```

5. Decide:
   - **All have a date**, or the release did not arrive to the migrations: it is safe to run `release.sh` again.
   - **One is `PENDING` and could have started**: the data can be half changed. Do not repeat it without thinking. Read that
     migration first: only if it can continue after a failure, as [the rules](development.md#migrations) ask, run `release.sh` again.
     If not, fix it in a new version.

The version is recorded with two moves of folders. If the server was turned off between them, `/opt/galactic/current` is missing. The
previous one is in `current.old`, which stays until a complete `release.sh` creates `current` again. This is accepted for the alpha.

## Problems

- **`MongoDB rejects MONGO_INITDB_ROOT_PASSWORD`**: the file has a different password from the one of the first installation.
  Recover it from your password manager. If it is the first installation and it was interrupted while MongoDB created
  the administrator, start again with empty volumes, as in the previous section.
- **`The password of game_app ... is not the one of the database`**: see [change a password](#change-a-password-of-mongodb).
- **`denied` or `unauthorized` when downloading**: the images are private. See [private images](#private-images).
- **The browser does not trust the certificate**: `... logs web`. Usually the DNS does not point to the server yet, or the
  ports 80 and 443 are closed in the firewall of OVH.
- **The activation email does not arrive**: `... logs auth-microservice | grep "Activation email"` shows the code of the
  error. [How to activate an account by hand](alpha/10-session-and-registration.md#activation-emails), with the console of MongoDB of
  this guide.
- **All the services are `unhealthy`**: look at `mongo` first, and at the free disk.

## Test it in your computer

It builds the images and installs the game with false secrets. It needs Docker and the ports 80, 443 and 5000 free. Its project,
networks and volumes are called `galactic-smoke`, and it deletes them at the end, also if it fails. It does not start if something with that
name already exists, or if the game is installed in that computer. The local environment is not changed:

```bash
docker build --file Dockerfile.prod --target backend --tag galactic-commander-backend .
```

```bash
docker build --file Dockerfile.prod --target web --tag galactic-commander-web .
```

```bash
deploy/smoke-test.sh galactic-commander-backend galactic-commander-web
```

This other test needs no Docker. It uses false commands to check what `release.sh` leaves running after an error in each step. It also
runs in every pull request:

```bash
deploy/release.test.sh
```

## Rehearsal

The 28th of December 2026, with Docker 29 in a Linux computer with 4 cores and 15 GB of RAM, false secrets, the domain
`localhost` and an SMTP server of test. The images came from a local registry, so the times have no real downloads.

**Installation**

- [x] First installation in empty volumes: replica set, users, 4 migrations, 2,880 planets, and all the services `healthy`.
- [x] Two accounts registered, activated with the link of the email (`https://`) and with a player. A research, a build and a
      fleet started with the API.
- [x] In the browser: login, dashboard, researches, galaxies and server status, with all their images. The page only calls its own
      domain, Google Fonts and `mui.com` (the image of the avatar in the header, which was already there).

**Updates**

- [x] Second version with a migration. The researches, fleets, builds, players and accounts continue, and the content is
      not duplicated.
- [x] A build and a fleet ended while the game was stopped. They were processed once, at their planned second, when it returned.
- [x] Only the frontend: the other four containers are not touched, and the browser gets the new page.
- [x] A migration that fails: the release stops, the web does not open and the installed version does not change.
- [x] Return to the first version after that failure.
- [x] Two releases at the same time: the second one is rejected.
- [x] Image registry not available: the release fails before stopping the game.
- [x] Missing, empty, weak or wrong secrets, a file that others can read, and missing volumes are rejected.

**Errors and interruptions**

Done after the review of the release script, with real containers. The first installation, the repeated release, the public addresses and the
rejection of weak secrets (smoke test) were also repeated. The rest of this page is from the first rehearsal.

- [x] An engine 15 minutes behind, with 895 pending tasks and the valid lock of another engine. It was `healthy` at once, but the APIs
      did not start until it recovered, 70 seconds later. All the tasks were processed.
- [x] An engine with a valid lock that does not advance: the release fails at the limit of time (reduced for the test).
- [x] Failure of the migrations, the engine, the game API and the web: all the services of the game stopped, MongoDB running, the exit code of the error, and
      the installed version and the history without changes. Also when the containers did not exist yet.
- [x] Image not available, and disk without space after the download: the game continues.
- [x] Failure of an update of only the web: the other four containers continue, and the command of the message returns to the installed web.
- [x] A slow migration, with `kill -9` to the release: the migration continued, and another release was rejected until it ended.
- [x] The terminal closed during a migration: the migration ended, and then the release stopped the game.
- [x] `Ctrl+C` while waiting for the engine and during a migration, and `SIGTERM` to the script: the game is stopped.
- [x] A service that cannot be stopped after an error, only with false commands (`release.test.sh`): the others are stopped and the message says it.
- [x] Variables with other values in the session, with real Docker Compose: the images, the project and the secrets are the ones of the
      files, a variable that is missing in the file is an error, and MongoDB creates the two users. The smoke test always checks it.
- [x] The history cannot be written, in a complete update and in one of only the web: the version is installed and the game continues.
- [x] MongoDB frozen while waiting for the engine, with a limit reduced to 25 seconds: the release failed after 25 seconds.
- [x] `current` missing, as after turning off the server between the two moves: a failed release keeps `current.old`, and a good one creates
      `current`.
- [x] The smoke test deletes only its resources when it ends, fails or is interrupted. It does not start if they exist or if the game is installed.
- [x] The rule of the [rehearsal with limited access](#limit-the-access-during-a-rehearsal), with two clients: only one enters by 443, both by 80, and the
      containers can still connect to the internet. The certificate of Let's Encrypt with this rule is not tested.

**Restarts**

- [x] Restart of the Docker service with everything running: the game answered after 3 seconds, without running migrations.
- [x] 40 seconds without MongoDB: the services wait, and they were `healthy` 4 seconds after it returned.
- [x] A killed engine starts again by itself.
- [x] `docker stop`: the engine finishes its cycle and closes its connections. The two APIs exit with code 0.

**Security**

- [x] From another IP, only 80 and 443 answer.
- [x] Two clients with different IPs have different limits of login. A false `X-Forwarded-For` does not avoid the limit.
- [x] MongoDB rejects connections without a user. The user of auth cannot read the game, and the one of the game cannot read the accounts
      or create users.
- [x] The secrets are not in the logs or in the images. A `.env` file does not enter the Docker build.
- [x] `/health` is not reachable through Caddy, also with other ways of writing it.
- [x] The web cannot reach MongoDB, and the engine cannot reach the internet.

**Numbers**

| What                               | Value                                                                |
| ---------------------------------- | -------------------------------------------------------------------- |
| Backend image                      | 87 MB to download, 378 MB in the disk (333 MB are Node.js)           |
| Web image                          | 94 MB to download, 232 MB in the disk (67 MB are images of the game) |
| Build of the backend without cache | 71 s, with the base images already downloaded                        |
| First installation                 | 16 s                                                                 |
| Complete update                    | 12 s                                                                 |
| Update of the frontend             | 2 s                                                                  |
| Memory without activity            | mongo 209 MB, engine 44 MB, game API 44 MB, auth 42 MB, web 15 MB    |
| CPU without activity               | less than 1% of a core for each container                            |

The VPS will be slower. **Not tested**: a large battle inside the limits of memory, and many players at the same time.

## Pending in the real server

These need the server, the domain or GitHub. Nobody has done them yet:

- [ ] The workflow **Release** publishes the first version, and the server downloads it from GHCR. It has never run: its conditions were only
      reviewed, and the check of the tag was tried in a local repository.
- [ ] Caddy gets a real certificate of Let's Encrypt for `galactic-commander.com`. The rehearsal used a local one.
- [ ] From another network, only 22, 80 and 443 answer. Repeat it with the Edge Network Firewall enabled.
- [ ] The logs of auth show the real IP of two players in different networks:
      `... logs auth-microservice | grep remoteAddress`.
- [ ] A real activation email arrives, and not to spam. Its link opens the game and activates the account.
- [ ] The game returns by itself after `sudo reboot`.
- [ ] Memory, CPU and duration of an update in the VPS, also with a large battle.
- [ ] The registration is restricted (another pull request) **before opening the alpha**.
