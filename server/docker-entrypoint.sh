#!/bin/sh
set -e

# Shared image entrypoint for Veriflow API and BullMQ Worker.
# Justification: api (src/index.js) and worker (src/worker.js) share identical
# Mongoose models, compiled TypeScript modules (dist/), and npm dependencies.
# Using one image with an explicit role argument eliminates duplicate builds
# and prevents schema/queue version drift between API and worker containers.

ROLE="${1:-api}"

case "$ROLE" in
  api)
    exec node src/index.js
    ;;
  worker)
    exec node src/worker.js
    ;;
  *)
    exec "$@"
    ;;
esac
