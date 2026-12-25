#!/usr/bin/env bash
# Replace the evidence/android-play branch with the reports in out/ and evidence/.
set -euo pipefail
work=$(mktemp -d)
cp -r evidence/. "$work/" 2>/dev/null || true
for file in build-info.json bundle-scan.json native-payload.txt merged-manifest.xml download-size.csv; do
  [[ -f "out/$file" ]] && cp "out/$file" "$work/"
done
(cd out && sha256sum unsigned.aab ./*-TEST-ONLY.apk) > "$work/sha256.txt" || true
cd "$work"
git init -q -b evidence/android-play
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
git commit -q -m "Evidence from run ${GITHUB_RUN_ID} at ${GITHUB_SHA}"
git -c "http.extraheader=AUTHORIZATION: basic $(printf 'x-access-token:%s' "$GH_TOKEN" | base64 -w0)" \
  push -q --force "https://github.com/${GITHUB_REPOSITORY}.git" evidence/android-play
