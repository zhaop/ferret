#!/usr/bin/env bash
# Start the existing development environment and forward web preview ports.
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

if ! docker info >/dev/null 2>&1; then
    printf 'Starting Docker Desktop; waiting for Docker to be ready...\n'
    open -g -a Docker
    deadline=$((SECONDS + 120))
    until docker info >/dev/null 2>&1; do
        if (( SECONDS >= deadline )); then
            printf 'Docker did not become ready within 120 seconds. Check Docker Desktop and try again.\n' >&2
            exit 1
        fi
        sleep 2
    done
fi

docker compose up -d --wait --no-build --pull never --no-recreate

forward_args=()
for (( port=8080; port<=8089; port++ )); do
    host_port=$((23350 + port - 8080))
    forward_args+=(-L "127.0.0.1:${host_port}:127.0.0.1:${port}")
done
printf 'Web previews: container ports 8080–8089 → host ports 23350–23359.\n'

control_socket="${TMPDIR:-/tmp}/ferret-web-${UID}.sock"
if ssh -S "$control_socket" -O check ferret-dev 2>/dev/null; then
    printf 'A web tunnel is already running.\n'
    exit 0
fi
if [[ -S "$control_socket" ]]; then
    rm -- "$control_socket"
fi

printf 'Starting web forwarding in the background.\n'
exec ssh -f -M -S "$control_socket" -N -T \
    -o ControlPersist=no \
    -o ExitOnForwardFailure=yes \
    -o ServerAliveInterval=30 \
    -o ServerAliveCountMax=3 \
    "${forward_args[@]}" ferret-dev
