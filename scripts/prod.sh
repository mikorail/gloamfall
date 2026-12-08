#!/bin/sh
# serves the production build (run `npm run build` first)
cd "$(dirname "$0")/.."
exec ./scripts/run-with-nvm.sh node_modules/.bin/vite preview --port 5197 --strictPort
