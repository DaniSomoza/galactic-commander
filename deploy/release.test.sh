#!/usr/bin/env bash
#
# Checks what release.sh leaves running after an error in each step. It needs no Docker: the commands
# "docker", "df" and "sleep" are replaced by false ones, which only remember the services that run.
#
#   deploy/release.test.sh

set -euo pipefail

REPOSITORY=$(cd "$(dirname "$0")/.." && pwd)
WORK_FOLDER=$(mktemp -d)
trap 'rm -r "$WORK_FOLDER"' EXIT

RELEASE_FOLDER=$WORK_FOLDER/releases/v0.0.2
export GALACTIC_ENV_FILE=$WORK_FOLDER/production.env
export PATH=$WORK_FOLDER/bin:$PATH
# read by the false commands
export RUNNING=$WORK_FOLDER/running CALLS=$WORK_FOLDER/calls FAIL_IN FREE_GB_AFTER_PULL MIGRATION

ALL='auth-microservice game-api-microservice game-engine mongo web'
mkdir -p "$WORK_FOLDER/bin" "$RELEASE_FOLDER" "$RUNNING"

cat > "$WORK_FOLDER/bin/docker" << 'EOF'
#!/usr/bin/env bash
case $1 in
  info) echo / ;;
  ps) echo "$MIGRATION" ;;
  compose)
    # the arguments after the files of configuration: "stop web", "run --rm -T --no-deps migrations"...
    command=$(sed 's/.*docker-compose.prod.yml //' <<< "$*")
    echo "$command" >> "$CALLS"
    services=$(grep -oE 'web|auth-microservice|game-api-microservice|game-engine|mongo$' <<< "$command")

    case $command in
      up*) for service in $services; do touch "$RUNNING/$service"; done ;;
      ps\ --services*) ls "$RUNNING" ;;
      exec*mongo*) cat > /dev/null ;;
    esac

    # a service that fails can be already running
    [[ -z $FAIL_IN || ! $command =~ $FAIL_IN ]] || exit 7
    if [[ $command == stop* ]]; then (cd "$RUNNING" && rm -f $services); fi
    ;;
esac
EOF
cat > "$WORK_FOLDER/bin/df" << 'EOF'
#!/usr/bin/env bash
if grep -q pull "$CALLS"; then echo "$FREE_GB_AFTER_PULL"; else echo 50; fi
EOF
printf '#!/usr/bin/env bash\n' > "$WORK_FOLDER/bin/sleep"
chmod +x "$WORK_FOLDER"/bin/*

cp "$REPOSITORY"/docker-compose.prod.yml "$REPOSITORY"/deploy/{release.sh,compose.sh,mongo-init.js} \
  "$RELEASE_FOLDER"
printf '%s\n' BACKEND_VERSION=v0.0.2 BACKEND_IMAGE=b2 WEB_VERSION=v0.0.2 WEB_IMAGE=w2 \
  > "$RELEASE_FOLDER/release.env"

secret=$(printf 'x%.0s' {1..32})
printf '%s\n' DOMAIN=localhost {JWT_SECRET,MONGO_INITDB_ROOT_PASSWORD}="$secret" \
  {AUTH_MONGO_PASSWORD,GAME_MONGO_PASSWORD}="$secret" > "$GALACTIC_ENV_FILE"
chmod 600 "$GALACTIC_ENV_FILE"

# test_release <description> <mode> <exit code> <version of the web and backend> <services running> [message]
# The version v0.0.1 is installed and running before each test
test_release() {
  local code=0 result
  rm -rf "$RUNNING" "$WORK_FOLDER/current" "$WORK_FOLDER/history.log"
  mkdir "$RUNNING" "$WORK_FOLDER/current"
  touch "$RUNNING"/{auth-microservice,game-api-microservice,game-engine,mongo,web}
  : > "$CALLS"
  cp "$RELEASE_FOLDER/compose.sh" "$RELEASE_FOLDER/docker-compose.prod.yml" "$WORK_FOLDER/current"
  sed 's/2$/1/' "$RELEASE_FOLDER/release.env" > "$WORK_FOLDER/current/release.env"

  "$RELEASE_FOLDER/release.sh" "$2" > "$WORK_FOLDER/output" 2>&1 || code=$?

  result="exit $code, $(sed -n 's/^[A-Z]*_IMAGE=//p' "$WORK_FOLDER/current/release.env" | paste -sd ' ')"
  result+=", history $(wc -l 2> /dev/null < "$WORK_FOLDER/history.log" || echo 0)"
  result+=", running: $(cd "$RUNNING" && echo *)"
  local history=0
  [ "$3" -ne 0 ] || history=1

  if [ "$result" != "exit $3, $4, history $history, running: $5" ] ||
    ! grep --quiet "${6:-}" "$WORK_FOLDER/output"; then
    cat "$WORK_FOLDER/output"
    echo "FAILED: $1"
    echo "  $result"
    exit 1
  fi
  echo "ok: $1"
}

reset() {
  FAIL_IN='' FREE_GB_AFTER_PULL=50 MIGRATION=''
}

reset
test_release 'complete update' full 0 'b2 w2' "$ALL"
test_release 'only the web' web 0 'b1 w2' "$ALL"
if grep --quiet --extended-regexp 'stop|engine|microservice' "$CALLS"; then
  echo 'FAILED: the update of the web touches other services'
  exit 1
fi

# before stopping the game, nothing changes
FAIL_IN=pull
test_release 'images not available' full 7 'b1 w1' "$ALL" 'has not changed'
test_release 'image of the web not available' web 7 'b1 w1' "$ALL" 'has not changed'
reset
FREE_GB_AFTER_PULL=4
test_release 'the images fill the disk' full 1 'b1 w1' "$ALL" 'only 4 GB free'
test_release 'the image of the web fills the disk' web 1 'b1 w1' "$ALL" 'only 4 GB free'
reset
MIGRATION='migrations-run-1 (Up 5 minutes)'
test_release 'an old migration is still running' full 1 'b1 w1' "$ALL" 'a migration is still running'

# after stopping it, only MongoDB stays
reset
for failure in 'exec.*mongosh' 'run.*migrations' 'up.*engine' 'exec.*ready' 'up.*api' 'up.*web$'; do
  code=7
  [ "$failure" != 'exec.*ready' ] || code=1
  FAIL_IN=$failure
  test_release "error in: $failure" full "$code" 'b1 w1' mongo 'The game is stopped'
done
FAIL_IN='up.*web$|stop auth-microservice$'
test_release 'a service cannot be stopped after an error' full 7 'b1 w1' 'auth-microservice mongo' \
  'still running: auth-microservice$'

FAIL_IN='up.*web$'
test_release 'error in the web, only the web' web 7 'b1 w1' "$ALL" 'return to the installed web'
