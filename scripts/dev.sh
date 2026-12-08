#!/bin/sh
cd "$(dirname "$0")/.."
exec ./scripts/run-with-nvm.sh npm run dev
