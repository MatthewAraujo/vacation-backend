#!/usr/bin/env bash
set -euo pipefail
parent=$(mktemp -d /tmp/vacation-XXXXXX)
socket="$parent/socket"
mkdir "$socket"
name="vacation-test-${parent##*-}"
image=postgis/postgis:17-3.5@sha256:01a6a70e41e6c4467c8f55f6063555ed72db2d6662cd0d571040d42eadaeb6f6
docker run --rm -d --name "$name" --network none --memory 768m --cpus 1 \
 --tmpfs /var/lib/postgresql/data:rw,size=384m \
 -v "$socket:/var/run/postgresql" -e POSTGRES_HOST_AUTH_METHOD=trust \
 -e POSTGRES_DB=vacation_test "$image" -c listen_addresses='' >/dev/null
trap 'docker stop "$name" >/dev/null' EXIT
export VACATION_SOCKET="$socket"
for i in {1..60}; do
 if docker exec "$name" sh -c 'test "$(cat /proc/1/comm)" = postgres && pg_isready -q -U postgres -d vacation_test'; then
  "$@"
  exit
 fi
 sleep 1
done
exit 1
