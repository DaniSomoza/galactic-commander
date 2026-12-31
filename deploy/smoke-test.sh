#!/usr/bin/env bash
#
# Installs two images in this computer with the same files and commands as in the server, and checks
# the result. The release workflow runs it before publishing the images:
#
#   deploy/smoke-test.sh <backend image> <web image>
#
# It uses false secrets, a local image registry and the domain "localhost". It needs the ports 80, 443
# and 5000. Its containers, networks and volumes have their own names (galactic-smoke), and it deletes
# them at the end. It does not run where the game is installed.

set -euo pipefail

BACKEND_IMAGE=$1
WEB_IMAGE=$2

VERSION=v0.0.0-smoke
REPOSITORY=$(cd "$(dirname "$0")/.." && pwd)
WORK_FOLDER=$(mktemp -d)
RELEASE_FOLDER=$WORK_FOLDER/releases/$VERSION
REGISTRY_CONTAINER=galactic-smoke-registry
VOLUMES=(galactic_smoke_mongo_data galactic_smoke_mongo_keyfile)
export GALACTIC_ENV_FILE=$WORK_FOLDER/production.env

# Prints the containers, volumes and networks of a name
find_resources() {
  docker ps --all --filter "name=$1" --format 'container {{.Names}}'
  docker volume ls --filter "name=$1" --format 'volume {{.Name}}'
  docker network ls --filter "name=$1" --format 'network {{.Name}}'
}

if [ -n "$(find_resources 'galactic[-_]alpha')" ]; then
  echo 'ERROR: the game is installed in this computer' >&2
  exit 1
fi

# Everything with this name is deleted at the end, so nothing can exist before
if [ -n "$(find_resources 'galactic[-_]smoke')" ]; then
  echo 'ERROR: there are resources of another smoke test. Wait for it, or delete them:' >&2
  find_resources 'galactic[-_]smoke' >&2
  exit 1
fi

clean() {
  local code=$?

  if [ "$code" -ne 0 ] && [ -f "$RELEASE_FOLDER/compose.sh" ]; then
    "$RELEASE_FOLDER/compose.sh" ps --all || true
    "$RELEASE_FOLDER/compose.sh" logs --tail 30 || true
  fi

  if [ -f "$RELEASE_FOLDER/compose.sh" ]; then
    "$RELEASE_FOLDER/compose.sh" --progress quiet down --volumes || true
  fi
  docker volume rm "${VOLUMES[@]}" > /dev/null || true
  docker rm --force --volumes "$REGISTRY_CONTAINER" > /dev/null || true
  rm -r "$WORK_FOLDER"
}
trap clean EXIT

fail() {
  echo "ERROR: $1" >&2
  exit 1
}

# check_url <expected status> <path> [text of the answer]
check_url() {
  local status
  status=$(curl --silent --insecure --output "$WORK_FOLDER/answer" --write-out '%{http_code}' \
    "https://localhost$2")

  [ "$status" = "$1" ] || fail "$2 answers $status instead of $1"
  grep --quiet "${3:-}" "$WORK_FOLDER/answer" || [ -z "${3:-}" ] || fail "$2 does not have: $3"
  echo "ok: $2 -> $1"
}

count_planets() {
  "$RELEASE_FOLDER/compose.sh" exec -T mongo sh -c \
    'mongosh "mongodb://$MONGO_INITDB_ROOT_USERNAME:$MONGO_INITDB_ROOT_PASSWORD@localhost/game?authSource=admin" --quiet --eval "db.planets.countDocuments()"'
}

# Publishes an image in the local registry and prints its name with the digest
publish() {
  local name=localhost:5000/$2
  docker tag "$1" "$name:$VERSION"
  docker push --quiet "$name:$VERSION" > /dev/null
  docker image inspect "$name:$VERSION" --format '{{join .RepoDigests "\n"}}' | grep "^$name@"
}

echo '==> prepare the release'
docker run --detach --name "$REGISTRY_CONTAINER" --publish 127.0.0.1:5000:5000 registry:2 > /dev/null
curl --silent --fail --retry 20 --retry-delay 1 --retry-all-errors http://localhost:5000/v2/ > /dev/null
cd "$WORK_FOLDER"
"$REPOSITORY/deploy/bundle.sh" "$VERSION" \
  "$(publish "$BACKEND_IMAGE" backend)" "$(publish "$WEB_IMAGE" web)"
mkdir releases
tar --extract --gzip --file "galactic-$VERSION.tar.gz" --directory releases
# only the names change
sed --in-place -e 's/galactic-alpha/galactic-smoke/' -e 's/galactic_alpha_/galactic_smoke_/' \
  "$RELEASE_FOLDER/docker-compose.prod.yml"

echo '==> the secrets of the local environment are rejected'
sed \
  -e 's/^DOMAIN=.*/DOMAIN=localhost/' \
  -e 's/^JWT_SECRET=.*/JWT_SECRET=12345/' \
  -e 's/^\(.*MONGO.*PASSWORD\)=$/\1=pass/' \
  -e 's/^EMAIL_HOST=.*/EMAIL_HOST=smtp.invalid/' \
  -e 's/^EMAIL_USERNAME=.*/EMAIL_USERNAME=smoke/' \
  -e 's/^EMAIL_PASSWORD=.*/EMAIL_PASSWORD=smoke/' \
  "$REPOSITORY/deploy/production.env.example" > "$GALACTIC_ENV_FILE"
chmod 600 "$GALACTIC_ENV_FILE"
docker volume create "${VOLUMES[0]}" > /dev/null
docker volume create "${VOLUMES[1]}" > /dev/null
if "$RELEASE_FOLDER/release.sh"; then
  fail 'weak secrets were accepted'
fi

echo '==> the variables of the session are ignored'
for name in COMPOSE_PROJECT_NAME $(sed -n 's/^\([A-Z_]*\)=.*/\1/p' "$GALACTIC_ENV_FILE" "$RELEASE_FOLDER/release.env"); do
  export "$name=inherited"
done
sed '/^EMAIL_HOST=/d' "$GALACTIC_ENV_FILE" > "$WORK_FOLDER/incomplete.env"
if GALACTIC_ENV_FILE=$WORK_FOLDER/incomplete.env "$RELEASE_FOLDER/compose.sh" config --quiet; then
  fail 'a variable of the session replaces one that is missing'
fi

echo '==> first installation'
for name in JWT_SECRET MONGO_INITDB_ROOT_PASSWORD AUTH_MONGO_PASSWORD GAME_MONGO_PASSWORD; do
  sed -i "s/^$name=.*/$name=$(openssl rand -hex 32)/" "$GALACTIC_ENV_FILE"
done
"$RELEASE_FOLDER/release.sh"
planets=$(count_planets)
[ "$planets" -gt 0 ] || fail 'there are no planets'
[ "$(docker inspect --format '{{.Config.Image}}' galactic-smoke-web-1)" = \
  "$(sed -n 's/^WEB_IMAGE=//p' "$RELEASE_FOLDER/release.env")" ] || fail 'the image is not the one of the release'
[ "$(docker exec galactic-smoke-game-engine-1 printenv GAME_VERSION)" = "$VERSION" ] ||
  fail 'the engine does not know its version'

echo '==> public addresses'
check_url 200 / '<div id="root">'
check_url 200 /register '<div id="root">'
check_url 200 /units '<div id="root">'
check_url 200 /units/ '<div id="root">'
check_url 200 '/user/activate?activationCode=1' '<div id="root">'
check_url 200 /placeholder.jpeg
check_url 404 /assets/missing.js
check_url 401 /api/auth/user
check_url 401 /api/game/server-status
check_url 404 /api/auth/health
check_url 404 /api/game/health
check_url 404 /api/other

echo '==> the same release again: the migrations are not repeated'
"$RELEASE_FOLDER/release.sh"
[ "$(count_planets)" = "$planets" ] || fail 'the content is duplicated'

echo 'The images work'
