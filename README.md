# Star Citizen Hangar Improvement – source

The add-on is written by hand as one Stylus style and five userscripts (no frameworks, no minifier,
no bundler). `ext/build.sh` turns them into the add-on with three small text edits:

1. `rsi-hangar-grid.css` -> `ext/content/style.css`: removes the Stylus-only
   `@-moz-document domain("robertsspaceindustries.com") {` first line and the matching last `}`.
2. `rsi-hangar-hires.user.js` -> `ext/content/hires.js`: sets `const DEBUG = false;` (console logging off).
3. `rsi-hangar-expand.user.js` -> `ext/content/expand.js`: copied unchanged.
4. `rsi-store-owned.user.js` -> `ext/content/store-owned.js`: copied unchanged.
5. `rsi-upgrade-images.user.js` -> `ext/content/upgrades.js`: copied unchanged.
6. `rsi-hangar-sort.user.js` -> `ext/content/sort.js`: copied unchanged.

Everything else in `ext/` (manifest.json, background.js, content/gm-shim.js, content/paints-known.js, popup/, icons/*.png) is used as is.
`content/paints-known.js` is a plain data list (paint names, store paths, image ids, prices) copied from the RSI store's public paint listing. It is a source file; the build does not create or change it.
`ext/icons/*.svg` are the hand-drawn sources of the PNG icons and are not included in the add-on.

## Build environment

- Operating system: Linux (built and verified on Ubuntu 24.04 LTS). macOS also works; on Windows use WSL.
- Programs (no Node, npm or other build tools are used):
  - a POSIX shell (`sh`, e.g. bash or dash)
  - GNU sed 4.x (verified with 4.9)
  - Info-ZIP zip 3.0
- Install on Ubuntu/Debian if missing:

      sudo apt-get update && sudo apt-get install -y sed zip

## Build, step by step

1. Unpack this source archive and open a terminal in the `sc-hangar-improvement` folder
   (the folder that contains this README).
2. Run:

       sh ext/build.sh

3. The script:
   - writes `ext/content/style.css` from `rsi-hangar-grid.css` (removes the first and last line, see above),
   - writes `ext/content/hires.js` from `rsi-hangar-hires.user.js` (sets DEBUG to false),
   - copies `rsi-hangar-expand.user.js` to `ext/content/expand.js` `rsi-store-owned.user.js` to `ext/content/store-owned.js` and `rsi-upgrade-images.user.js` to `ext/content/upgrades.js`,
   - zips `manifest.json`, `background.js`, `content/`, `popup/` and `icons/` (PNG files only) from `ext/`.
4. Output: `sc-hangar-improvement.xpi` in the `sc-hangar-improvement` folder. Its files are identical to the
   submitted add-on (compare with `unzip` + `diff -r`).

## ext/content/img

Two RSI store pictures (Scorpius - Stinger Paint, Railen - Hyaotan Paint) with the Chairman's Club banner/badge that
RSI painted into them removed by hand (filled in from the surrounding background). They are shown on those two hangar
cards instead of the store picture; the add-on draws its own small Chairman's Club badge on the card. Not generated
by the build; the files are used as they are.

Unofficial fan-made add-on, not affiliated with Cloud Imperium Games or Roberts Space Industries.
Star Citizen® is a trademark of Cloud Imperium Rights LLC.
