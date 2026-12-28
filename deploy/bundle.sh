#!/usr/bin/env bash
#
# Creates galactic-<version>.tar.gz with the files that the server needs to install a version.
# The release workflow and the smoke test use it:
#
#   deploy/bundle.sh v0.0.1 <backend image> <web image>

set -euo pipefail

VERSION=$1
BACKEND_IMAGE=$2
WEB_IMAGE=$3

REPOSITORY=$(cd "$(dirname "$0")/.." && pwd)
WORK_FOLDER=$(mktemp -d)
trap 'rm -r "$WORK_FOLDER"' EXIT

mkdir "$WORK_FOLDER/$VERSION"
cp "$REPOSITORY"/docker-compose.prod.yml \
  "$REPOSITORY"/deploy/{release.sh,compose.sh,mongo-init.js,production.env.example} \
  "$WORK_FOLDER/$VERSION"

cat > "$WORK_FOLDER/$VERSION/release.env" << EOF
# Images of this version. They are identified by their digest, so they never change.
BACKEND_VERSION=$VERSION
BACKEND_IMAGE=$BACKEND_IMAGE
WEB_VERSION=$VERSION
WEB_IMAGE=$WEB_IMAGE
EOF

tar --create --gzip --owner=0 --group=0 --file "galactic-$VERSION.tar.gz" \
  --directory "$WORK_FOLDER" "$VERSION"
echo "Created galactic-$VERSION.tar.gz"
