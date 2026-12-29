#!/usr/bin/env bash
#
# Checks what release.sh leaves running after an error in each step. It needs no Docker: the commands
# "docker" and "df" are replaced by false ones, which only remember the services that run.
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
export RUNNING=$WORK_FOLDER/running CALLS=$WORK_FOLDER/calls FAIL_IN FREE_GB_AFTER_PULL MIGRATION \
  ENGINE

ALL='auth-microservice game-api-microservice game-engine mongo web'
mkdir -p "$WORK_FOLDER/bin" "$RELEASE_FOLDER" "$RUNNING"

cat > "$WORK_FOLDER/bin/docker" << 'EOF'
#!/usr/bin/env bash
case $1 in
  info) echo / ;;
  ps) echo "$MIGRATION" ;;
  compose)
    if env | grep --quiet '=inherited$'; then exit 8; fi

    # the arguments after the files of configuration: "stop web", "run --rm -T --no-deps migrations"...
    command=$(sed 's/.*docker-compose.prod.yml //' <<< "$*")
    echo "$command" >> "$CALLS"
    services=$(grep -oE 'web|auth-microservice|game-api-microservice|game-engine|mongo$' <<< "$command")

    case $command in
      up*) for service in $services; do touch "$RUNNING/$service"; done ;;
      ps\ --services*) ls "$RUNNING" ;;
      exec*mongo*) cat > /dev/null ;;
      # ENGINE has the result of each check
      exec*ready)
        case $(cut -d ' ' -f "$(grep -c ready "$CALLS")" <<< "$ENGINE") in
          behind) echo 'The clock of the engine is 9 s behind' && exit 1 ;;
          slow) sleep 1.5 && exit 1 ;;
          blocked) sleep 60 ;;
        esac
        ;;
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
cat > "$WORK_FOLDER/bin/mv" << 'EOF'
#!/usr/bin/env bash
[[ -z $FAIL_IN || ! "mv $*" =~ $FAIL_IN ]] || exit 7
exec /usr/bin/mv "$@"
EOF
chmod +x "$WORK_FOLDER"/bin/*

cp "$REPOSITORY"/docker-compose.prod.yml "$REPOSITORY"/deploy/{release.sh,compose.sh,mongo-init.js} \
  "$RELEASE_FOLDER"
# the same waits, but in seconds instead of minutes. The total is long: a slow computer must not fail
sed --in-place -e 's/^ENGINE_CHECK_SECONDS=.*/ENGINE_CHECK_SECONDS=1/' \
  -e 's/^MAX_ENGINE_CHECK_SECONDS=.*/MAX_ENGINE_CHECK_SECONDS=2/' \
  -e 's/^MAX_ENGINE_WAIT_SECONDS=.*/MAX_ENGINE_WAIT_SECONDS=30/' "$RELEASE_FOLDER/release.sh"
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
  [ -z "$FULL_HISTORY" ] || ln -s /dev/full "$WORK_FOLDER/history.log"

  "$RELEASE_FOLDER/release.sh" "$2" > "$WORK_FOLDER/output" 2>&1 || code=$?

  result="exit $code, $(sed -n 's/^[A-Z]*_IMAGE=//p' "$WORK_FOLDER/current/release.env" | paste -sd ' ')"
  result+=", history $([ ! -f "$WORK_FOLDER/history.log" ] || wc -l < "$WORK_FOLDER/history.log")"
  result+=", running: $(cd "$RUNNING" && echo *)"
  local history=''
  [ "$3" -ne 0 ] || [ -n "$FULL_HISTORY" ] || history=1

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
  FAIL_IN='' FREE_GB_AFTER_PULL=50 MIGRATION='' ENGINE='' FULL_HISTORY=''
}

reset
test_release 'complete update' full 0 'b2 w2' "$ALL"
test_release 'only the web' web 0 'b1 w2' "$ALL"
if grep --quiet --extended-regexp 'stop|engine|microservice' "$CALLS"; then
  echo 'FAILED: the update of the web touches other services'
  exit 1
fi

# the variables of the session never reach Docker Compose
(
  for name in COMPOSE_PROJECT_NAME $(sed -n 's/.*[$]{\([A-Z_]*\):.*/\1/p' "$RELEASE_FOLDER/docker-compose.prod.yml"); do
    export "$name=inherited"
  done
  test_release 'variables of the session' full 0 'b2 w2' "$ALL"
)

# the version is installed, also if the history fails
FULL_HISTORY=yes
test_release 'error in the history' full 0 'b2 w2' "$ALL" 'WARNING: v0.0.2 is installed'
test_release 'error in the history, only the web' web 0 'b1 w2' "$ALL" 'WARNING: v0.0.2 is installed'
reset
FAIL_IN='ps --all'
test_release 'error showing the services' full 0 'b2 w2' "$ALL" 'WARNING: v0.0.2 is installed'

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
for failure in 'exec.*mongosh' 'run.*migrations' 'up.*engine' 'up.*api' 'up.*web$' 'mv .*current '; do
  FAIL_IN=$failure
  test_release "error in: $failure" full 7 'b1 w1' mongo 'The game is stopped'
done
FAIL_IN='up.*web$|stop auth-microservice$'
test_release 'a service cannot be stopped after an error' full 7 'b1 w1' 'auth-microservice mongo' \
  'still running: auth-microservice$'

FAIL_IN='up.*web$'
test_release 'error in the web, only the web' web 7 'b1 w1' "$ALL" 'return to the installed web'
FAIL_IN='mv .*release.env'
test_release 'error saving the version, only the web' web 7 'b1 w1' "$ALL" 'return to the installed web'

# the time of the engine: 2 seconds for each check
reset
ENGINE='behind blocked ready'
test_release 'the engine recovers after some checks' full 0 'b2 w2' "$ALL" 'is 9 s behind'
# and 6 seconds in total
sed --in-place 's/^MAX_ENGINE_WAIT_SECONDS=.*/MAX_ENGINE_WAIT_SECONDS=6/' "$RELEASE_FOLDER/release.sh"
for ENGINE in 'behind behind behind behind behind behind' 'slow slow slow slow slow slow' 'blocked blocked blocked'; do
  start=$SECONDS
  test_release "the engine does not recover: $ENGINE" full 1 'b1 w1' mongo 'pending time in 6 seconds'
  if [ $((SECONDS - start)) -gt 20 ] || grep --quiet 'up.*api' "$CALLS"; then
    echo 'FAILED: the wait is too long, or the APIs were started'
    exit 1
  fi
done

# a release that was interrupted while it saved "current"
reset
mv "$WORK_FOLDER/current" "$WORK_FOLDER/current.old"
FAIL_IN='run.*migrations'
"$RELEASE_FOLDER/release.sh" > /dev/null 2>&1 || true
[ -f "$WORK_FOLDER/current.old/release.env" ] || (echo 'FAILED: the installed version is lost' && exit 1)
echo 'ok: the only copy of the installed version stays'
