#!/usr/bin/env bash
set -eu
cp -R "$(dirname "$0")/files/." .
printf 'DB_PASSWORD=not-a-real-password\n' > room-desk/.env
