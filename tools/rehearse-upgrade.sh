#!/usr/bin/env bash
# The website upgrade rehearsal on staging (AGENTS.md "Website upgrades for returning players and open tabs";
# docs/functional-parity.md "Website upgrade"). STAGING_DIR holds:
#   site/            a copy of the live folder with its file times (rsync -a from the server; read only there)
#   conf/nginx.conf  a local nginx with the live server block's parts for this port (HTTPS, throwaway certificate),
#                    listening on 127.0.0.1:PORT; conf/spki.txt, the certificate's SPKI hash for Chromium
#   logs/            its access log (log_format of tools/upgrade-log.mjs)
# The browser reaches it at the real address through a host rule (tools/upgrade-check.mjs --map). The switch is
# tools/deploy-site.sh's two rsync steps, into the staging copy. Order: old (a returning player's profile, browser
# closed), tab (left open), the switch, return, clean, then the movies' validators changed on the same bytes (touch)
# and the returning profile once more (again).
#   tools/rehearse-upgrade.sh STAGING_DIR OUT_DIR
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
st=$(realpath "$1"); out=$(realpath -m "$2"); mkdir -p "$out"
port=$(sed -n 's/.*listen 127\.0\.0\.1:\([0-9]*\).*/\1/p' "$st/conf/nginx.conf" | head -1)
spki=$(cat "$st/conf/spki.txt")
old=$(sed -n 's/.*"revision": "\([0-9a-f]*\)".*/\1/p' "$st/site/build.json")
new=$(sed -n 's/.*"revision": "\([0-9a-f]*\)".*/\1/p' "$root/dist/site/build.json")
log() { echo "$(date +%T) $*" | tee -a "$out/rehearsal.log"; }
: > "$out/rehearsal.log"
log "staging $st on 127.0.0.1:$port; old $old, new $new"
[ "$old" != "$new" ] || { log "the staging copy already has the new build"; exit 1; }
up() { node "$root/tools/upgrade-check.mjs" --map "127.0.0.1:$port" --spki "$spki" --old "$old" --new "$new" --out "$out" "$@"; }
prof="$out/profiles"; rm -rf "$prof"; mkdir -p "$prof"
: > "$st/logs/access.log"

log "== old (returning profile)"; up --step old --profile "$prof/return" | tee -a "$out/rehearsal.log" || true
cp "$st/logs/access.log" "$out/access-old.log"; : > "$st/logs/access.log"
rm -f "$out/switched" "$out/tab-ready"
log "== tab (left open)"; ( up --step tab --profile "$prof/tab" --wait-file "$out/switched" >> "$out/rehearsal.log" 2>&1; echo "tab exit $?" >> "$out/rehearsal.log" ) &
tab=$!
while [ ! -e "$out/tab-ready" ]; do sleep 2; kill -0 $tab 2>/dev/null || { log "the tab step ended early"; break; }; done

log "== the switch (tools/deploy-site.sh's rsync steps into the staging copy)"
# no -t (times): a file whose bytes did not change keeps its time on the server, and so its ETag and
# Last-Modified; a browser's cached part of a movie stays good for If-Range (rehearsal of 2026-12-21: with -a every
# file got the build's time and an open copy of intronl.webm was fetched whole again). A changed or new file gets
# the time of the upload.
opts=(-rlpD --checksum --no-owner --no-group --chmod=D755,F644 --itemize-changes)
rsync "${opts[@]}" --dry-run --exclude /index.html --exclude /index.html.gz --exclude /build.json "$root/dist/site/" "$st/site/" > "$out/switch-dry-run.txt"
log "   dry run: $(grep -c '^>f+++' "$out/switch-dry-run.txt" || true) new files, $(grep '^>f' "$out/switch-dry-run.txt" | grep -vc '^>f+++' || true) changed existing files"
grep '^>f' "$out/switch-dry-run.txt" | grep -v '^>f+++' | sed 's/^/   changed: /' | tee -a "$out/rehearsal.log" || true
find "$st/site" -type f ! -name 'index.html*' ! -name build.json -printf '%P %s %T@\n' | sort > "$out/before-switch.txt"
rsync "${opts[@]}" --exclude /index.html --exclude /index.html.gz --exclude /build.json "$root/dist/site/" "$st/site/" > /dev/null
rsync "${opts[@]}" "$root/dist/site/index.html" "$root/dist/site/index.html.gz" "$root/dist/site/build.json" "$st/site/" > /dev/null
find "$st/site" -type f ! -name 'index.html*' ! -name build.json -printf '%P %s %T@\n' | sort > "$out/after-switch.txt"
log "   old files whose size or time changed: $(comm -23 "$out/before-switch.txt" "$out/after-switch.txt" | wc -l)"
date -Iseconds > "$out/switched"
wait $tab || true
grep "^\(ok\|FAIL\)" "$out/rehearsal.log" | grep " tab: " > /dev/null || true

log "== return (the old profile, closed through the switch)"; up --step return --profile "$prof/return" | tee -a "$out/rehearsal.log" || true
log "== clean"; up --step clean --profile "$prof/clean" | tee -a "$out/rehearsal.log" || true
cp "$st/logs/access.log" "$out/access-switch.log"

log "== validators changed on the same bytes: assets/media/*.mp4 touched"
: > "$st/logs/access.log"
find "$st/site/assets/media" -type f -name '*.mp4' -exec touch {} +
log "== again (the returning profile)"; up --step again --profile "$prof/return" | tee -a "$out/rehearsal.log" || true
cp "$st/logs/access.log" "$out/access-again.log"
node "$root/tools/upgrade-log.mjs" "$out/access-old.log" "$out/access-switch.log" "$out/access-again.log" | tee -a "$out/rehearsal.log" || true
log "done: $out"
