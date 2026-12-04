#!/bin/sh
# Builds the extension from the userscript/Stylus sources one folder up, then zips it to an .xpi
set -e
cd "$(dirname "$0")"
SRC=..
# CSS: drop the Stylus-only @-moz-document wrapper (first line and the final closing brace)
sed '1{/^@-moz-document/d}' "$SRC/rsi-hangar-grid.css" | sed '$ {/^}$/d}' > content/style.css
# Scripts: as they are, but with debug logging off for the high-res script
sed 's/^\(\s*const DEBUG = \)true;/\1false;/' "$SRC/rsi-hangar-hires.user.js" > content/hires.js
cp "$SRC/rsi-hangar-expand.user.js" content/expand.js
cp "$SRC/rsi-store-owned.user.js" content/store-owned.js
cp "$SRC/rsi-upgrade-images.user.js" content/upgrades.js
cp "$SRC/rsi-hangar-sort.user.js" content/sort.js
rm -f ../sc-hangar-improvement.xpi
zip -qr -X ../sc-hangar-improvement.xpi manifest.json background.js content popup icons -x "icons/*.svg"
echo "built ../sc-hangar-improvement.xpi"
