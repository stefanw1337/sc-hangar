# SC Hangar Ship Planner

A Firefox add-on for Star Citizen: plan the modules of the modular ships (MISC Endeavor, RSI Galaxy, Aegis Retaliator,
RSI Apollo, RSI Aurora Mk II, Drake Caterpillar, Aegis Redeemer, Anvil Carrack, Origin 600i) and see what a layout costs - hull and every module, and what a ready-made
set saves.

- The ship is RSI's own holoviewer model (the 3D model on RSI's ship pages), loaded from robertsspaceindustries.com,
  seen from above, the side or the front, or turned with the mouse. Hologram, silver or gunmetal.
- Click a module position on the ship (or in the row under it) to choose a module. RSI's rules are followed
  (one Landing Bay, two Bio-dome pairs at most and not side by side, Medical Bay and Supercollider over two positions …).
- Endeavor modules are shown as 3D models (made from RSI's module renders) on the ship.
- Save layouts by name (kept in your browser).
- Opens from the toolbar button, or from the "Ship planner" button in your RSI hangar (My Gear → Pledges).

Works on its own, and alongside SC Hangar Improvement and HangarXPLOR.

## Building

    sh ext/build.sh      # -> sc-hangar-ship-planner.xpi

No build tools needed: ext/ holds the add-on as it ships. Third-party code (unmodified) is in ext/planner/vendor
(three.js r147 and its GLTF loader, MIT; the OpenCTM decoder by Juan Mellado, MIT); see vendor/README.txt.
Prices: Star Citizen Wiki and RSI's pledge store.

The Endeavor module models are not in the add-on: the planner loads them from the GitHub repository
stefanw1337/sc-hangar, branch ship-planner, folder models/ (the models/ folder here). Without them, or offline, the
modules are drawn as simple shapes; if RSI's ship model can't be loaded either, a flat drawing is shown.

Unofficial fan-made add-on, not affiliated with Cloud Imperium Games or Roberts Space Industries.
Star Citizen® is a trademark of Cloud Imperium Rights LLC.
