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
- Stealth loadout: pick any ship, and the planner swaps in the stealthiest component of each size (power plant,
  coolers, shields, radar, quantum drive), can keep just one power plant and one cooler, switch weapons and shields
  off (left fitted, on no pips), and put every system on the fewest pips it runs on (radar and life support on). "Open in Erkul" opens the loadout in Erkul's calculator (erkul.games),
  which shows its signature with that build's numbers; "Open in SPViewer" opens the ship there (SPViewer can't be
  handed a loadout from outside, so the parts are swapped there by hand). LIVE or PTU: both sites open with the one
  chosen (their own LIVE / PTU switch is set). The parts come from the game data
  (scunpacked-data), and so does a list of the stealthiest ships with this build (EM worked out as Erkul does, and the
  cross-section), with a tick for ships with cargo only: `python3 tools/stealth.py ships.json ship-items.json <game version> > ext/planner/stealth-data.js`.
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
