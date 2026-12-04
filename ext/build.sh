#!/bin/sh
# Zips the extension to an .xpi (nothing is generated: the files in ext/ are the source)
set -e
cd "$(dirname "$0")"
rm -f ../sc-hangar-ship-planner.xpi
zip -qr -X ../sc-hangar-ship-planner.xpi manifest.json background.js content planner icons -x "icons/*.svg"
echo "built ../sc-hangar-ship-planner.xpi"
