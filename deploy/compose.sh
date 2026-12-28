#!/usr/bin/env bash
#
# Docker Compose with the configuration of production. Examples:
#
#   sudo /opt/galactic/current/compose.sh ps
#   sudo /opt/galactic/current/compose.sh logs --follow game-engine

set -euo pipefail

FOLDER=$(cd "$(dirname "$0")" && pwd)

exec docker compose \
  --env-file "${GALACTIC_ENV_FILE:-/etc/galactic/production.env}" \
  --env-file "$FOLDER/release.env" \
  --file "$FOLDER/docker-compose.prod.yml" \
  "$@"
