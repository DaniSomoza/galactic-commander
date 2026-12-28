#!/usr/bin/env bash
#
# Installs the version of this folder, for the first time or over another version:
#
#   sudo /opt/galactic/releases/v0.0.1/release.sh        the whole game
#   sudo /opt/galactic/releases/v0.0.1/release.sh web    only the frontend
#
# It stops at the first error. If the game was already stopped, it leaves it stopped, with MongoDB
# running. The guide is docs/deployment.md.

set -euo pipefail

MODE=${1:-full}
RELEASE_FOLDER=$(cd "$(dirname "$0")" && pwd)
GALACTIC_FOLDER=$(cd "$RELEASE_FOLDER/../.." && pwd)
CURRENT_FOLDER=$GALACTIC_FOLDER/current
ENV_FILE=${GALACTIC_ENV_FILE:-/etc/galactic/production.env}
SERVICES_FILE=$RELEASE_FOLDER/docker-compose.prod.yml

MIN_FREE_GB=5
MAX_WAIT_SECONDS=180

# Wait before each check of the engine. The same time as in isEngineReady.ts
ENGINE_CHECK_SECONDS=5
MAX_ENGINE_CHECK_SECONDS=30
# Everything together: waits and checks
MAX_ENGINE_WAIT_SECONDS=600

step='check the configuration'

# What this release has touched: nothing, the web or the game (all the services of the application)
touched=nothing

compose() {
  "$RELEASE_FOLDER/compose.sh" "$@"
}

start_step() {
  step=$1
  echo "==> $step"
}

fail() {
  echo "ERROR: $1" >&2
  exit 1
}

show_services() {
  compose ps --all --format 'table {{.Service}}\t{{.Image}}\t{{.Status}}'
}

# Stops the application after an error. It tries all the services, also if one cannot be stopped
stop_game() {
  echo 'Stopping the web, the APIs and the engine. MongoDB continues.'

  local service
  for service in web auth-microservice game-api-microservice game-engine; do
    compose stop "$service" || echo "ERROR: cannot stop $service"
  done

  local running
  if ! running=$(compose ps --services --status running --status restarting --status paused); then
    echo 'ERROR: the state of the services is unknown'
  else
    running=$(sed '/^mongo$/d' <<< "$running" | paste --serial --delimiters ' ')
    [ -z "$running" ] && echo 'The game is stopped.' || echo "ERROR: still running: $running"
  fi

  running=$(find_migration)
  [ -z "$running" ] || echo "A migration is still running: $running"
}

finish() {
  local code=$?
  [ "$code" -ne 0 ] || return 0

  # Nothing can interrupt the end, not even a lost connection. The exit code does not change
  trap '' HUP INT TERM PIPE
  set +e

  {
    echo "The release has FAILED in the step: $step"

    case $touched in
      nothing) echo 'It has not changed the services or the data.' ;;
      web)
        show_services
        echo 'The engine, the APIs and MongoDB have not been touched. To return to the installed web:'
        echo "$CURRENT_FOLDER/compose.sh up --detach --no-deps --wait web"
        ;;
      game)
        stop_game
        show_services
        echo 'See "A failed release" in docs/deployment.md before starting anything.'
        ;;
    esac
  } >&2
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# If the connection is lost, the current command ends. A migration is not cut in the middle
trap '' HUP

read_variable() {
  sed -n "s/^$1=//p" "$2" | tail -n 1
}

check_configuration() {
  [ -r "$ENV_FILE" ] || fail "cannot read $ENV_FILE (use sudo)"

  case $(stat -c %a "$ENV_FILE") in
    *00) ;;
    *) fail "other users can read $ENV_FILE. Run: chmod 600 $ENV_FILE" ;;
  esac

  # Docker Compose reports the variables that are missing or empty. Never print the whole
  # configuration: it has the secrets.
  compose config --quiet

  # The secrets of the local environment are shorter. Other characters would need to be encoded in
  # the MongoDB connection.
  local name
  for name in JWT_SECRET MONGO_INITDB_ROOT_PASSWORD AUTH_MONGO_PASSWORD GAME_MONGO_PASSWORD; do
    [[ $(read_variable "$name" "$ENV_FILE") =~ ^[A-Za-z0-9_-]{32,}$ ]] ||
      fail "$name needs at least 32 letters or numbers. Generate it with: openssl rand -hex 32"
  done

  [[ $(read_variable DOMAIN "$ENV_FILE") =~ ^[a-z0-9.-]+$ ]] ||
    fail 'DOMAIN is only the name of the domain, without https:// or paths'

  local suffix volume
  for suffix in mongo_data mongo_keyfile; do
    volume=$(sed -n "s/^    name: \(.*_$suffix\)$/\1/p" "$SERVICES_FILE")
    docker volume inspect "$volume" > /dev/null 2>&1 ||
      fail "the volume $volume does not exist. Only in the first installation, create it: docker volume create $volume"
  done
}

check_free_space() {
  local free_gb
  free_gb=$(df --output=avail --block-size=1G "$(docker info --format '{{.DockerRootDir}}')" | tail -n 1)

  [ "$free_gb" -ge "$MIN_FREE_GB" ] ||
    fail "only $free_gb GB free, $MIN_FREE_GB GB are needed. See \"Free disk\" in docs/deployment.md"
}

# If this script is killed, its migration can continue in Docker, without the lock of the script.
# "docker compose ps" does not show it
find_migration() {
  docker ps --format '{{.Names}} ({{.Status}})' \
    --filter "label=com.docker.compose.project=$(sed -n 's/^name: //p' "$SERVICES_FILE")" \
    --filter label=com.docker.compose.service=migrations
}

check_no_migration() {
  local migration
  migration=$(find_migration)

  [ -z "$migration" ] ||
    fail "a migration is still running: $migration. See \"An interrupted release\" in docs/deployment.md"
}

# Starts services with this version and waits until their healthchecks pass
start() {
  compose up --detach --no-deps --wait --wait-timeout "$MAX_WAIT_SECONDS" "$@"
}

# The healthcheck only says that the engine works. The game opens when it has recovered the time that
# it was stopped. It always waits before a check, so a recent clock cannot be of the previous engine
wait_engine() {
  local limit=$((SECONDS + MAX_ENGINE_WAIT_SECONDS)) check_seconds delay

  while
    check_seconds=$((limit - SECONDS - ENGINE_CHECK_SECONDS))
    [ "$check_seconds" -gt 0 ]
  do
    [ "$check_seconds" -le "$MAX_ENGINE_CHECK_SECONDS" ] || check_seconds=$MAX_ENGINE_CHECK_SECONDS
    sleep "$ENGINE_CHECK_SECONDS"

    if delay=$(timeout --kill-after=5 "$check_seconds" "$RELEASE_FOLDER/compose.sh" \
      exec -T --env ENGINE_LOG_LEVEL=silent game-engine \
      node packages/game-engine/dist/healthcheck.js ready < /dev/null); then
      return
    fi

    echo "${delay:-The engine does not answer}"
  done

  fail "the engine has not recovered the pending time in $MAX_ENGINE_WAIT_SECONDS seconds"
}

prepare_mongo() {
  compose up --detach mongo

  # The script and the passwords do not stay in the container. Docker Compose takes the passwords from
  # production.env
  compose exec -T --env AUTH_MONGO_PASSWORD --env GAME_MONGO_PASSWORD mongo \
    mongosh --quiet --norc --nodb --file /dev/stdin < "$RELEASE_FOLDER/mongo-init.js"

  start mongo
}

# "current" has the files of the installed version, for the daily commands. Its files are prepared in
# another folder, so it never mixes two versions
prepare_current() {
  rm -rf "$CURRENT_FOLDER.new"
  # without "current", "current.old" is the only copy of the installed version
  [ ! -d "$CURRENT_FOLDER" ] || rm -rf "$CURRENT_FOLDER.old"
  mkdir "$CURRENT_FOLDER.new"
  cp "$RELEASE_FOLDER"/{compose.sh,docker-compose.prod.yml,release.env} "$CURRENT_FOLDER.new"
}

# Two moves are not atomic: if the server turns off between them, "current" does not exist and the
# previous version is in "current.old". See "An interrupted release" in docs/deployment.md
save_current() {
  if [ -d "$CURRENT_FOLDER" ]; then
    mv "$CURRENT_FOLDER" "$CURRENT_FOLDER.old"
  fi
  mv "$CURRENT_FOLDER.new" "$CURRENT_FOLDER"
}

# Only information for the administrator: the installed version is the one of "current"
save_history() {
  echo "$(date --utc +%Y-%m-%dT%H:%M:%SZ) $version $MODE" >> "$GALACTIC_FOLDER/history.log" ||
    echo "WARNING: $version is installed, but it could not be written in history.log. Check the free disk" >&2
}

release_everything() {
  check_no_migration

  start_step 'download the images'
  compose --profile migrations pull --quiet
  check_free_space
  prepare_current

  start_step 'stop the web, the APIs and the engine'
  touched=game
  compose stop web
  compose stop auth-microservice game-api-microservice
  compose stop game-engine

  start_step 'prepare MongoDB'
  prepare_mongo

  start_step 'run the migrations'
  check_no_migration
  compose run --rm -T --no-deps migrations

  start_step 'start the engine'
  start game-engine

  start_step 'wait until the engine recovers the pending time'
  wait_engine

  start_step 'start the APIs'
  start auth-microservice game-api-microservice

  start_step 'start the web'
  start web

  start_step 'record the installed version'
  save_current
}

release_web() {
  [ -f "$CURRENT_FOLDER/release.env" ] || fail 'install the whole game first'

  start_step 'download the image'
  compose pull --quiet web
  check_free_space

  start_step 'start the web'
  touched=web
  start web

  start_step 'record the installed version'

  # the backend stays in its version
  {
    grep '^BACKEND_' "$CURRENT_FOLDER/release.env"
    grep '^WEB_' "$RELEASE_FOLDER/release.env"
  } > "$CURRENT_FOLDER/release.env.new"
  mv "$CURRENT_FOLDER/release.env.new" "$CURRENT_FOLDER/release.env"
}

[ "$MODE" = full ] || [ "$MODE" = web ] || fail 'usage: release.sh [web]'

# Only one release at the same time. The system frees the lock when the script ends
exec 9> "$GALACTIC_FOLDER/release.lock"
flock --nonblock 9 || fail 'another release is running'

start_step 'check the configuration'
check_configuration
check_free_space
version=$(read_variable WEB_VERSION "$RELEASE_FOLDER/release.env")

if [ "$MODE" = web ]; then
  release_web
else
  release_everything
fi

# The version is installed: from here, an error does not stop the game
trap - EXIT
save_history
echo "Installed: $version ($MODE)"
show_services || echo "WARNING: $version is installed, but the services could not be shown" >&2
