#!/usr/bin/env bash
# Run from the validated Lepoglava checkout. Only the built profile goes live.
set -euo pipefail
cd "$(dirname "$0")/../.."
sha=$(git rev-parse --verify HEAD)
git diff --exit-code HEAD -- lepoglava tour LICENSE package.json package-lock.json
[[ -z $(git ls-files --others --exclude-standard -- lepoglava tour) ]]
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 ]]
npm run build
for file in lepoglava/dist/*.php lepoglava/deployment/index.php; do php -l "$file"; done
git diff --check
lock=${LEPOGLAVA_RELEASE_LOCK:?Set LEPOGLAVA_RELEASE_LOCK to the shared release lock path}
[[ $lock =~ ^/[a-zA-Z0-9_./-]+/[.]release[.]lock$ ]]
remote=(ssh -o BatchMode=yes -o StrictHostKeyChecking=yes "${LEPOGLAVA_SSH_HOST:?Set LEPOGLAVA_SSH_HOST to your deployment SSH alias}")
stage=$("${remote[@]}" 'mktemp -d /var/tmp/lepoglava.XXXXXXXX')
[[ $stage =~ ^/var/tmp/lepoglava\.[a-zA-Z0-9]+$ ]]
trap '"${remote[@]}" "rm -rf -- $stage"' EXIT
tar -C lepoglava -czf - dist deployment/index.php deployment/lepoglava.conf |
    "${remote[@]}" "tar -C $stage -xzf -"
"${remote[@]}" "bash -s -- $stage $sha $lock" < lepoglava/deployment/receive.sh
