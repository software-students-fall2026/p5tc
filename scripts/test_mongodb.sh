#!/usr/bin/env bash
# Run with bash scripts/test_mongodb.sh from a checkout shared with Docker.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd -P)
project="p5tc-it-$(python3 -c 'import uuid; print(uuid.uuid4().hex)')"
volume="${project}_archives"
export COMPOSE_DISABLE_ENV_FILE=1 ARCHIVE_STORE=mongo
unset COMPOSE_ENV_FILES COMPOSE_PROFILES

test_compose() {
    docker compose -f "$root/compose.yaml" -p "$project" --profile mongo "$@"
}

# Refuse to reuse a project, even if a previous run was interrupted.
containers=$(docker container ls -aq --filter "label=com.docker.compose.project=$project")
networks=$(docker network ls -q --filter "name=${project}_default")
volumes=$(docker volume ls -q --filter "name=$volume")
if [[ -n "$containers$networks$volumes" ]]; then
    echo "Refusing to reuse Docker resources for $project" >&2
    exit 1
fi

# A fixed volume name or host mount would bypass Compose project isolation.
test_compose config --format json | python3 -c '
import json
import sys

config = json.load(sys.stdin)
project = sys.argv[1]
volumes = config["volumes"]
mounts = config["services"]["mongodb"]["volumes"]
if (
    set(volumes) != {"archives"}
    or volumes["archives"]["name"] != project + "_archives"
    or volumes["archives"].get("external")
    or volumes["archives"].get("driver", "local") != "local"
    or volumes["archives"].get("driver_opts")
    or config["networks"]["default"]["name"] != project + "_default"
    or len(mounts) != 1
    or mounts[0]["type"] != "volume"
    or mounts[0]["source"] != "archives"
    or mounts[0]["target"] != "/data/db"
):
    sys.exit("Refusing to use an unexpected Compose storage configuration")
' "$project"

owns_volume() {
    local owner
    owner=$(docker volume inspect --format \
        '{{index .Labels "com.docker.compose.project"}}:{{index .Labels "com.docker.compose.volume"}}' \
        "$volume") || return 1
    [[ "$owner" == "$project:archives" ]]
}

identify_mongodb() {
    local mounted
    owns_volume || { echo "Unexpected volume ownership for $volume" >&2; exit 1; }
    container=$(test_compose ps -q mongodb)
    mounted=$(docker container inspect --format \
        '{{range .Mounts}}{{if eq .Destination "/data/db"}}{{.Type}}:{{.Name}}{{end}}{{end}}' \
        "$container")
    if [[ "$mounted" != "volume:$volume" ]]; then
        echo "MongoDB did not mount $volume at /data/db" >&2
        exit 1
    fi
    host=$(docker container inspect --format '{{.Config.Hostname}}' "$container")
    echo "MongoDB container $container uses $volume"
}

run_backend() {
    test_compose run --rm --no-deps -T \
        -e "P5TC_TEST_MONGO_HOST=$host" \
        -e "P5TC_EXPECTED_DIGEST=${digest:-}" \
        -v "$root/backend/integration_tests:/app/backend/integration_tests:ro" \
        backend python "$@"
}

cleanup() {
    local status=$?
    local -a args
    trap - EXIT
    args=(down --rmi local)
    if owns_volume; then
        args+=(--volumes)
    else
        echo "Cannot confirm ownership of $volume. Skipping volume removal." >&2
        if [[ $status -eq 0 ]]; then status=1; fi
    fi
    if ! test_compose "${args[@]}"; then
        echo "Cleanup failed for $project. Check its resources." >&2
        if [[ $status -eq 0 ]]; then status=1; fi
    fi
    exit "$status"
}

echo "Using disposable Compose project $project"
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP

test_compose up --wait --wait-timeout 90 mongodb
identify_mongodb
test_compose build backend
suite=backend.integration_tests
run_backend -m unittest -v "$suite.test_initialization"
run_backend -m unittest -v "$suite.test_indexes" "$suite.test_storage"

# Retain only a checksum outside MongoDB. Do not start Flask again until the
# fresh client has checked the original documents on the same named volume.
digest=$(run_backend -m "$suite.support")
if [[ ! "$digest" =~ ^[0-9a-f]{64}$ ]]; then
    echo "Could not capture the pre-recreation archive digest" >&2
    exit 1
fi
previous=$container
test_compose up --no-deps --force-recreate --wait --wait-timeout 90 mongodb
identify_mongodb
if [[ "$container" == "$previous" ]]; then
    echo "Expected a new MongoDB container" >&2
    exit 1
fi
run_backend -m unittest -v \
    "$suite.test_indexes.MongoIndexTests.test_unique_indexes" "$suite.test_persistence"
