#!/bin/sh
# Runs Vale on the hand-written docs. The Google and write-good style packages are gitignored,
# so download them on first use in a fresh checkout (needs network once).
set -e
if [ ! -d .vale/styles/Google ] || [ ! -d .vale/styles/write-good ]; then
  vale sync
fi
paths=""
for p in README.md CLAUDE.md CONTRIBUTING.md SECURITY.md cortex skills; do
  [ -e "$p" ] && paths="$paths $p"
done
# shellcheck disable=SC2086
exec vale --glob="*.md" $paths
