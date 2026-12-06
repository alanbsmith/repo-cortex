#!/bin/sh
# Runs Vale on the hand-written docs. The Google and write-good style packages are gitignored,
# so download them on first use in a fresh checkout (needs network once).
set -e
if ! command -v vale >/dev/null 2>&1; then
  echo "Vale isn't installed. Install it (brew install vale, or see https://vale.sh/docs/install), then run this again." >&2
  exit 1
fi
if [ ! -d .vale/styles/Google ] || [ ! -d .vale/styles/write-good ]; then
  vale sync
fi
paths=""
for p in README.md AGENTS.md CONTRIBUTING.md SECURITY.md cortex skills; do
  [ -e "$p" ] && paths="$paths $p"
done
# shellcheck disable=SC2086
exec vale --glob="*.md" $paths
