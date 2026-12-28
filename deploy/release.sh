#!/usr/bin/env bash
#
# Installs the version of this folder, for the first time or over another version:
#
#   sudo /opt/galactic/releases/v0.0.1/release.sh        the whole game
#   sudo /opt/galactic/releases/v0.0.1/release.sh web    only the frontend
#
# It stops at the first error. The guide is docs/deployment.md.

set -euo pipefail

MODE=${1:-full}
RELEASE_FOLDER=$(cd "$(dirname "$0")" && pwd)
GALACTIC_FOLDER=$(cd "$RELEASE_FOLDER/../.." && pwd)
CURRENT_FOLDER=$GALACTIC_FOLDER/current
ENV_FILE=${GALACTIC_ENV_FILE:-/etc/galactic/production.env}

MIN_FREE_GB=5
MAX_WAIT_SECONDS=180

step='check the configuration'
is_stopped=false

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

show_result() {
  local code=$?

  if [ "$code" -ne 0 ]; then
    echo "The release has FAILED in the step: $step" >&2

    if [ "$is_stopped" = true ]; then
      echo 'The game is stopped and the data is still in MongoDB.' >&2
      echo 'See "A failed release" in docs/deployment.md before starting anything.' >&2
    fi
  fi
}
trap show_result EXIT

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

  local volume
  for volume in galactic_alpha_mongo_data galactic_alpha_mongo_keyfile; do
    docker volume inspect "$volume" > /dev/null 2>&1 ||
      fail "the volume $volume does not exist. Only in the first installation, create it: docker volume create $volume"
  done
}

check_free_space() {
  local free_gb
  free_gb=$(df --output=avail --block-size=1G "$(docker info --format '{{.DockerRootDir}}')" | tail -n 1)

  [ "$free_gb" -ge "$MIN_FREE_GB" ] || fail "only $free_gb GB free, $MIN_FREE_GB GB are needed"
}

# Starts services with this version and waits until their healthchecks pass
start() {
  compose up --detach --no-deps --wait --wait-timeout "$MAX_WAIT_SECONDS" "$@"
}

prepare_mongo() {
  compose up --detach mongo

  # the script and the passwords do not stay in the container
  AUTH_MONGO_PASSWORD=$(read_variable AUTH_MONGO_PASSWORD "$ENV_FILE") \
    GAME_MONGO_PASSWORD=$(read_variable GAME_MONGO_PASSWORD "$ENV_FILE") \
    compose exec -T --env AUTH_MONGO_PASSWORD --env GAME_MONGO_PASSWORD mongo \
    mongosh --quiet --norc --nodb --file /dev/stdin < "$RELEASE_FOLDER/mongo-init.js"

  start mongo
}

release_everything() {
  start_step 'download the images'
  compose --profile migrations pull --quiet

  start_step 'stop the web, the APIs and the engine'
  is_stopped=true
  compose stop web
  compose stop auth-microservice game-api-microservice
  compose stop game-engine

  start_step 'prepare MongoDB'
  prepare_mongo

  start_step 'run the migrations'
  compose run --rm --no-deps migrations

  start_step 'start the engine'
  start game-engine

  start_step 'start the APIs'
  start auth-microservice game-api-microservice

  start_step 'start the web'
  start web
  is_stopped=false

  # from now on, "current" is the version for the daily commands
  mkdir -p "$CURRENT_FOLDER"
  cp "$RELEASE_FOLDER"/{compose.sh,docker-compose.prod.yml,release.env} "$CURRENT_FOLDER"
}

release_web() {
  [ -f "$CURRENT_FOLDER/release.env" ] || fail 'install the whole game first'

  start_step 'download the image'
  compose pull --quiet web

  start_step 'start the web'
  start web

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

if [ "$MODE" = web ]; then
  release_web
else
  release_everything
fi

version=$(read_variable WEB_VERSION "$RELEASE_FOLDER/release.env")
echo "$(date --utc +%Y-%m-%dT%H:%M:%SZ) $version $MODE" >> "$GALACTIC_FOLDER/history.log"

"$CURRENT_FOLDER/compose.sh" ps --format 'table {{.Service}}\t{{.Image}}\t{{.Status}}'
echo "Installed: $version ($MODE)"
