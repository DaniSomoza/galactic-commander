#!/usr/bin/env bash
#
# Docker Compose with the configuration of production. Examples:
#
#   sudo /opt/galactic/current/compose.sh ps
#   sudo /opt/galactic/current/compose.sh logs --follow game-engine

set -euo pipefail

FOLDER=$(cd "$(dirname "$0")" && pwd)

# The variables of the session would have priority over the files. release.test.sh checks that none of
# docker-compose.prod.yml is missing here
unset COMPOSE_PROJECT_NAME BACKEND_VERSION BACKEND_IMAGE WEB_IMAGE DOMAIN JWT_SECRET JWT_EXPIRATION_TIME \
  MONGO_INITDB_ROOT_PASSWORD AUTH_MONGO_PASSWORD GAME_MONGO_PASSWORD ENGINE_LOG_LEVEL \
  EMAIL_HOST EMAIL_PORT EMAIL_FROM EMAIL_USERNAME EMAIL_PASSWORD

exec docker compose \
  --env-file "${GALACTIC_ENV_FILE:-/etc/galactic/production.env}" \
  --env-file "$FOLDER/release.env" \
  --file "$FOLDER/docker-compose.prod.yml" \
  "$@"
