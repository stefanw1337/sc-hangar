# SC Hangar Ship Planner - module models

3D models of ship modules for the Firefox add-on SC Hangar Ship Planner. The planner loads them from here (this folder,
models/ on the ship-planner branch of stefanw1337/sc-hangar, via raw.githubusercontent.com) when it shows a ship; they are not part of the add-on package.

- `<ship>-<module>.glb` - the whole module (both pods of a pair, or the Landing Bay hangar)
- `<ship>-<module>-half.glb` - one pod only (the starboard one); the planner puts it on both sides, mirrored
- `index.json` - the models that exist here, each with a version (the first characters of its SHA-1), so the
  planner fetches a model again when it changes. Update it when adding or changing a model.

Made by stefanw1337 with Tripo3D from RSI's module renders (as shown on the Star Citizen Wiki), then cleaned up.
Unofficial fan work, not affiliated with Cloud Imperium Games or Roberts Space Industries. Star Citizen®, the
ships and their designs belong to Cloud Imperium Rights LLC.
