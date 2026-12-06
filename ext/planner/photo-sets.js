// The ships' pictures on the Star Citizen Wiki, from every side and in every paint the wiki has them in (made by
// tools/photos.py from the wiki's file list): ship id -> paint ('' = standard) -> side -> path under media.starcitizen.tools
'use strict';
// eslint-disable-next-line no-unused-vars
const PHOTO_SETS = {
 'retaliator': {
  '': {
   'above': 'thumb/e/ed/Retaliator_in_space_-_Above.jpg/1920px-Retaliator_in_space_-_Above.jpg.webp',
   'below': 'thumb/9/9d/Retaliator_in_space_-_Below.jpg/1920px-Retaliator_in_space_-_Below.jpg.webp',
   'front': 'thumb/c/ce/Retaliator_in_space_-_Front.jpg/1920px-Retaliator_in_space_-_Front.jpg.webp',
   'port': 'thumb/a/a6/Retaliator_in_space_-_Port.jpg/1920px-Retaliator_in_space_-_Port.jpg.webp',
   'rear': 'thumb/5/5c/Retaliator_in_space_-_Rear.jpg/1920px-Retaliator_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/3/3e/Retaliator_in_space_-_Isometric.jpg/1920px-Retaliator_in_space_-_Isometric.jpg.webp'
  },
  'Backlash': {
   'above': 'thumb/b/b1/Retaliator_Backlash_in_space_-_Above.jpg/1920px-Retaliator_Backlash_in_space_-_Above.jpg.webp',
   'below': 'thumb/b/b7/Retaliator_Backlash_in_space_-_Below.jpg/1920px-Retaliator_Backlash_in_space_-_Below.jpg.webp',
   'front': 'thumb/c/c4/Retaliator_Backlash_in_space_-_Front.jpg/1920px-Retaliator_Backlash_in_space_-_Front.jpg.webp',
   'port': 'thumb/b/b5/Retaliator_Backlash_in_space_-_Port.png/1920px-Retaliator_Backlash_in_space_-_Port.png.webp',
   'rear': 'thumb/4/41/Retaliator_Backlash_in_space_-_Rear.png/1920px-Retaliator_Backlash_in_space_-_Rear.png.webp',
   'isometric': 'thumb/d/d9/Retaliator_Backlash_in_space_-_Isometric.jpg/1920px-Retaliator_Backlash_in_space_-_Isometric.jpg.webp'
  },
  'Calico': {
   'above': 'thumb/0/04/Retaliator_Calico_in_space_-_Above.jpg/1920px-Retaliator_Calico_in_space_-_Above.jpg.webp',
   'below': 'thumb/5/5c/Retaliator_Calico_in_space_-_Below.jpg/1920px-Retaliator_Calico_in_space_-_Below.jpg.webp',
   'front': 'thumb/8/81/Retaliator_Calico_in_space_-_Front.png/1920px-Retaliator_Calico_in_space_-_Front.png.webp',
   'port': 'thumb/f/f5/Retaliator_Calico_in_space_-_Port.jpg/1920px-Retaliator_Calico_in_space_-_Port.jpg.webp',
   'rear': 'thumb/2/27/Retaliator_Calico_in_space_-_Rear.png/1920px-Retaliator_Calico_in_space_-_Rear.png.webp',
   'isometric': 'thumb/7/7b/Retaliator_Calico_in_space_-_Isometric.jpg/1920px-Retaliator_Calico_in_space_-_Isometric.jpg.webp'
  },
  'Grey': {
   'above': 'thumb/f/f4/Retaliator_Grey_in_space_-_Above.jpg/1920px-Retaliator_Grey_in_space_-_Above.jpg.webp',
   'below': 'thumb/e/eb/Retaliator_Grey_in_space_-_Below.jpg/1920px-Retaliator_Grey_in_space_-_Below.jpg.webp',
   'front': 'thumb/d/d0/Retaliator_Grey_in_space_-_Front.jpg/1920px-Retaliator_Grey_in_space_-_Front.jpg.webp',
   'port': 'thumb/1/1c/Retaliator_Grey_in_space_-_Port.jpg/1920px-Retaliator_Grey_in_space_-_Port.jpg.webp',
   'rear': 'thumb/0/0b/Retaliator_Grey_in_space_-_Rear.jpg/1920px-Retaliator_Grey_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/8/87/Retaliator_Grey_in_space_-_Isometric.jpg/1920px-Retaliator_Grey_in_space_-_Isometric.jpg.webp'
  },
  'IBlue_Gold': {
   'above': 'thumb/9/95/Retaliator_IBlue_Gold_in_space_-_Above.jpg/1920px-Retaliator_IBlue_Gold_in_space_-_Above.jpg.webp',
   'below': 'thumb/d/dc/Retaliator_IBlue_Gold_in_space_-_Below.jpg/1920px-Retaliator_IBlue_Gold_in_space_-_Below.jpg.webp',
   'front': 'thumb/f/fb/Retaliator_IBlue_Gold_in_space_-_Front.png/1920px-Retaliator_IBlue_Gold_in_space_-_Front.png.webp',
   'port': 'thumb/c/ca/Retaliator_IBlue_Gold_in_space_-_Port.png/1920px-Retaliator_IBlue_Gold_in_space_-_Port.png.webp',
   'rear': 'thumb/1/14/Retaliator_IBlue_Gold_in_space_-_Rear.png/1920px-Retaliator_IBlue_Gold_in_space_-_Rear.png.webp',
   'isometric': 'thumb/c/ce/Retaliator_IBlue_Gold_in_space_-_Isometric.jpg/1920px-Retaliator_IBlue_Gold_in_space_-_Isometric.jpg.webp'
  },
  'Twilight': {
   'above': 'thumb/a/af/Retaliator_Twilight_in_space_-_Above.jpg/1920px-Retaliator_Twilight_in_space_-_Above.jpg.webp',
   'below': 'thumb/d/dd/Retaliator_Twilight_in_space_-_Below.jpg/1920px-Retaliator_Twilight_in_space_-_Below.jpg.webp',
   'front': 'thumb/4/49/Retaliator_Twilight_in_space_-_Front.png/1920px-Retaliator_Twilight_in_space_-_Front.png.webp',
   'port': 'thumb/7/7a/Retaliator_Twilight_in_space_-_Port.png/1920px-Retaliator_Twilight_in_space_-_Port.png.webp',
   'rear': 'thumb/b/bd/Retaliator_Twilight_in_space_-_Rear.png/1920px-Retaliator_Twilight_in_space_-_Rear.png.webp',
   'isometric': 'thumb/b/bf/Retaliator_Twilight_in_space_-_Isometric.jpg/1920px-Retaliator_Twilight_in_space_-_Isometric.jpg.webp'
  },
  'Underbrush': {
   'above': 'thumb/1/17/Retaliator_Underbrush_in_space_-_Above.jpg/1920px-Retaliator_Underbrush_in_space_-_Above.jpg.webp',
   'below': 'thumb/2/28/Retaliator_Underbrush_in_space_-_Below.jpg/1920px-Retaliator_Underbrush_in_space_-_Below.jpg.webp',
   'front': 'thumb/f/f3/Retaliator_Underbrush_in_space_-_Front.png/1920px-Retaliator_Underbrush_in_space_-_Front.png.webp',
   'port': 'thumb/d/db/Retaliator_Underbrush_in_space_-_Port.png/1920px-Retaliator_Underbrush_in_space_-_Port.png.webp',
   'rear': 'thumb/c/c6/Retaliator_Underbrush_in_space_-_Rear.png/1920px-Retaliator_Underbrush_in_space_-_Rear.png.webp',
   'isometric': 'thumb/b/b8/Retaliator_Underbrush_in_space_-_Isometric.jpg/1920px-Retaliator_Underbrush_in_space_-_Isometric.jpg.webp'
  }
 },
 'caterpillar': {
  '': {
   'above': 'thumb/3/3a/Caterpillar_in_space_-_Above.jpg/1920px-Caterpillar_in_space_-_Above.jpg.webp',
   'below': 'thumb/2/2d/Caterpillar_in_space_-_Below.jpg/1920px-Caterpillar_in_space_-_Below.jpg.webp',
   'front': 'thumb/9/99/Caterpillar_in_space_-_Front.jpg/1920px-Caterpillar_in_space_-_Front.jpg.webp',
   'port': 'thumb/f/fe/Caterpillar_in_space_-_Port.jpg/1920px-Caterpillar_in_space_-_Port.jpg.webp',
   'rear': 'thumb/3/36/Caterpillar_in_space_-_Rear.jpg/1920px-Caterpillar_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/b/b3/Caterpillar_in_space_-_Isometric.jpg/1920px-Caterpillar_in_space_-_Isometric.jpg.webp'
  },
  'BIS_2949': {
   'above': 'thumb/7/76/Caterpillar_BIS_2949_in_space_-_Above.jpg/1920px-Caterpillar_BIS_2949_in_space_-_Above.jpg.webp',
   'below': 'thumb/5/53/Caterpillar_BIS_2949_in_space_-_Below.jpg/1920px-Caterpillar_BIS_2949_in_space_-_Below.jpg.webp',
   'front': 'thumb/4/47/Caterpillar_BIS_2949_in_space_-_Front.jpg/1920px-Caterpillar_BIS_2949_in_space_-_Front.jpg.webp',
   'port': 'thumb/4/4b/Caterpillar_BIS_2949_in_space_-_Port.jpg/1920px-Caterpillar_BIS_2949_in_space_-_Port.jpg.webp',
   'rear': 'thumb/8/8a/Caterpillar_BIS_2949_in_space_-_Rear.jpg/1920px-Caterpillar_BIS_2949_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/0/03/Caterpillar_BIS_2949_in_space_-_Isometric.jpg/1920px-Caterpillar_BIS_2949_in_space_-_Isometric.jpg.webp'
  },
  'DTH': {
   'above': 'thumb/1/1d/Caterpillar_DTH_in_space_-_Above.jpg/1920px-Caterpillar_DTH_in_space_-_Above.jpg.webp',
   'below': 'thumb/4/42/Caterpillar_DTH_in_space_-_Below.jpg/1920px-Caterpillar_DTH_in_space_-_Below.jpg.webp',
   'front': 'thumb/6/63/Caterpillar_DTH_in_space_-_Front.jpg/1920px-Caterpillar_DTH_in_space_-_Front.jpg.webp',
   'port': 'thumb/0/0a/Caterpillar_DTH_in_space_-_Port.jpg/1920px-Caterpillar_DTH_in_space_-_Port.jpg.webp',
   'rear': 'thumb/9/90/Caterpillar_DTH_in_space_-_Rear.jpg/1920px-Caterpillar_DTH_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/e/eb/Caterpillar_DTH_in_space_-_Isometric.jpg/1920px-Caterpillar_DTH_in_space_-_Isometric.jpg.webp'
  },
  'FF': {
   'above': 'thumb/b/be/Caterpillar_FF_in_space_-_Above.jpg/1920px-Caterpillar_FF_in_space_-_Above.jpg.webp',
   'below': 'thumb/c/c3/Caterpillar_FF_in_space_-_Below.jpg/1920px-Caterpillar_FF_in_space_-_Below.jpg.webp',
   'front': 'thumb/e/ec/Caterpillar_FF_in_space_-_Front.jpg/1920px-Caterpillar_FF_in_space_-_Front.jpg.webp',
   'port': 'thumb/2/29/Caterpillar_FF_in_space_-_Port.jpg/1920px-Caterpillar_FF_in_space_-_Port.jpg.webp',
   'rear': 'thumb/8/8d/Caterpillar_FF_in_space_-_Rear.jpg/1920px-Caterpillar_FF_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/d/d9/Caterpillar_FF_in_space_-_Isometric.jpg/1920px-Caterpillar_FF_in_space_-_Isometric.jpg.webp'
  },
  'Ghoulish_Green': {
   'above': 'thumb/9/93/Caterpillar_Ghoulish_Green_in_space_-_Above.jpg/1920px-Caterpillar_Ghoulish_Green_in_space_-_Above.jpg.webp',
   'below': 'thumb/f/ff/Caterpillar_Ghoulish_Green_in_space_-_Below.jpg/1920px-Caterpillar_Ghoulish_Green_in_space_-_Below.jpg.webp',
   'front': 'thumb/8/83/Caterpillar_Ghoulish_Green_in_space_-_Front.jpg/1920px-Caterpillar_Ghoulish_Green_in_space_-_Front.jpg.webp',
   'port': 'thumb/9/9b/Caterpillar_Ghoulish_Green_in_space_-_Port.png/1920px-Caterpillar_Ghoulish_Green_in_space_-_Port.png.webp',
   'rear': 'thumb/c/c2/Caterpillar_Ghoulish_Green_in_space_-_Rear.jpg/1920px-Caterpillar_Ghoulish_Green_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/0/03/Caterpillar_Ghoulish_Green_in_space_-_Isometric.jpg/1920px-Caterpillar_Ghoulish_Green_in_space_-_Isometric.jpg.webp'
  },
  'IceBreak': {
   'above': 'thumb/a/a4/Caterpillar_IceBreak_in_space_-_Above.jpg/1920px-Caterpillar_IceBreak_in_space_-_Above.jpg.webp',
   'below': 'thumb/3/3d/Caterpillar_IceBreak_in_space_-_Below.jpg/1920px-Caterpillar_IceBreak_in_space_-_Below.jpg.webp',
   'front': 'thumb/f/ff/Caterpillar_IceBreak_in_space_-_Front.jpg/1920px-Caterpillar_IceBreak_in_space_-_Front.jpg.webp',
   'port': 'thumb/e/ed/Caterpillar_IceBreak_in_space_-_Port.jpg/1920px-Caterpillar_IceBreak_in_space_-_Port.jpg.webp',
   'rear': 'thumb/4/4a/Caterpillar_IceBreak_in_space_-_Rear.jpg/1920px-Caterpillar_IceBreak_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/b/b2/Caterpillar_IceBreak_in_space_-_Isometric.jpg/1920px-Caterpillar_IceBreak_in_space_-_Isometric.jpg.webp'
  },
  'Mistwalker': {
   'above': 'thumb/e/ea/Caterpillar_Mistwalker_in_space_-_Above.jpg/1920px-Caterpillar_Mistwalker_in_space_-_Above.jpg.webp',
   'below': 'thumb/d/dd/Caterpillar_Mistwalker_in_space_-_Below.jpg/1920px-Caterpillar_Mistwalker_in_space_-_Below.jpg.webp',
   'front': 'thumb/b/bd/Caterpillar_Mistwalker_in_space_-_Front.jpg/1920px-Caterpillar_Mistwalker_in_space_-_Front.jpg.webp',
   'port': 'thumb/4/4c/Caterpillar_Mistwalker_in_space_-_Port.jpg/1920px-Caterpillar_Mistwalker_in_space_-_Port.jpg.webp',
   'rear': 'thumb/6/67/Caterpillar_Mistwalker_in_space_-_Rear.jpg/1920px-Caterpillar_Mistwalker_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/d/da/Caterpillar_Mistwalker_in_space_-_Isometric.jpg/1920px-Caterpillar_Mistwalker_in_space_-_Isometric.jpg.webp'
  },
  'Pirate': {
   'above': 'thumb/5/50/Caterpillar_Pirate_in_space_-_Above.jpg/1920px-Caterpillar_Pirate_in_space_-_Above.jpg.webp',
   'below': 'thumb/5/56/Caterpillar_Pirate_in_space_-_Below.jpg/1920px-Caterpillar_Pirate_in_space_-_Below.jpg.webp',
   'front': 'thumb/3/30/Caterpillar_Pirate_in_space_-_Front.jpg/1920px-Caterpillar_Pirate_in_space_-_Front.jpg.webp',
   'port': 'thumb/0/07/Caterpillar_Pirate_in_space_-_Port.jpg/1920px-Caterpillar_Pirate_in_space_-_Port.jpg.webp',
   'rear': 'thumb/7/76/Caterpillar_Pirate_in_space_-_Rear.jpg/1920px-Caterpillar_Pirate_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/a/a9/Caterpillar_Pirate_in_space_-_Isometric.jpg/1920px-Caterpillar_Pirate_in_space_-_Isometric.jpg.webp'
  },
  'Polar': {
   'above': 'thumb/9/95/Caterpillar_Polar_in_space_-_Above.jpg/1920px-Caterpillar_Polar_in_space_-_Above.jpg.webp',
   'below': 'thumb/0/02/Caterpillar_Polar_in_space_-_Below.jpg/1920px-Caterpillar_Polar_in_space_-_Below.jpg.webp',
   'front': 'thumb/4/4a/Caterpillar_Polar_in_space_-_Front.jpg/1920px-Caterpillar_Polar_in_space_-_Front.jpg.webp',
   'port': 'thumb/0/0f/Caterpillar_Polar_in_space_-_Port.jpg/1920px-Caterpillar_Polar_in_space_-_Port.jpg.webp',
   'isometric': 'thumb/6/60/Caterpillar_Polar_in_space_-_Isometric.jpg/1920px-Caterpillar_Polar_in_space_-_Isometric.jpg.webp'
  },
  'Stormbringer': {
   'above': 'thumb/c/c4/Caterpillar_Stormbringer_in_space_-_Above.jpg/1920px-Caterpillar_Stormbringer_in_space_-_Above.jpg.webp',
   'below': 'thumb/a/a1/Caterpillar_Stormbringer_in_space_-_Below.jpg/1920px-Caterpillar_Stormbringer_in_space_-_Below.jpg.webp',
   'front': 'thumb/8/85/Caterpillar_Stormbringer_in_space_-_Front.jpg/1920px-Caterpillar_Stormbringer_in_space_-_Front.jpg.webp',
   'port': 'thumb/8/85/Caterpillar_Stormbringer_in_space_-_Port.jpg/1920px-Caterpillar_Stormbringer_in_space_-_Port.jpg.webp',
   'rear': 'thumb/3/30/Caterpillar_Stormbringer_in_space_-_Rear.jpg/1920px-Caterpillar_Stormbringer_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/9/97/Caterpillar_Stormbringer_in_space_-_Isometric.jpg/1920px-Caterpillar_Stormbringer_in_space_-_Isometric.jpg.webp'
  }
 },
 'redeemer': {
  '': {
   'above': 'thumb/e/ed/Redeemer_in_space_-_Above.jpg/1920px-Redeemer_in_space_-_Above.jpg.webp',
   'below': 'thumb/6/6b/Redeemer_in_space_-_Below.jpg/1920px-Redeemer_in_space_-_Below.jpg.webp',
   'front': 'thumb/2/27/Redeemer_in_space_-_Front.jpg/1920px-Redeemer_in_space_-_Front.jpg.webp',
   'port': 'thumb/b/b9/Redeemer_in_space_-_Port.jpg/1920px-Redeemer_in_space_-_Port.jpg.webp',
   'rear': 'thumb/6/64/Redeemer_in_space_-_Rear.jpg/1920px-Redeemer_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/c/c3/Redeemer_in_space_-_Isometric.jpg/1920px-Redeemer_in_space_-_Isometric.jpg.webp'
  },
  'BIS2953': {
   'above': 'thumb/5/54/Redeemer_BIS2953_in_space_-_Above.jpg/1920px-Redeemer_BIS2953_in_space_-_Above.jpg.webp',
   'below': 'thumb/2/27/Redeemer_BIS2953_in_space_-_Below.jpg/1920px-Redeemer_BIS2953_in_space_-_Below.jpg.webp',
   'front': 'thumb/0/04/Redeemer_BIS2953_in_space_-_Front.jpg/1920px-Redeemer_BIS2953_in_space_-_Front.jpg.webp',
   'port': 'thumb/9/91/Redeemer_BIS2953_in_space_-_Port.jpg/1920px-Redeemer_BIS2953_in_space_-_Port.jpg.webp',
   'rear': 'thumb/5/5f/Redeemer_BIS2953_in_space_-_Rear.jpg/1920px-Redeemer_BIS2953_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/1/1e/Redeemer_BIS2953_in_space_-_Isometric.jpg/1920px-Redeemer_BIS2953_in_space_-_Isometric.jpg.webp'
  },
  'Fortuna': {
   'above': 'thumb/6/6f/Redeemer_Fortuna_in_space_-_Above.jpg/1920px-Redeemer_Fortuna_in_space_-_Above.jpg.webp',
   'below': 'thumb/9/94/Redeemer_Fortuna_in_space_-_Below.jpg/1920px-Redeemer_Fortuna_in_space_-_Below.jpg.webp',
   'front': 'thumb/9/95/Redeemer_Fortuna_in_space_-_Front.jpg/1920px-Redeemer_Fortuna_in_space_-_Front.jpg.webp',
   'port': 'thumb/4/4f/Redeemer_Fortuna_in_space_-_Port.jpg/1920px-Redeemer_Fortuna_in_space_-_Port.jpg.webp',
   'rear': 'thumb/3/39/Redeemer_Fortuna_in_space_-_Rear.jpg/1920px-Redeemer_Fortuna_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/f/f1/Redeemer_Fortuna_in_space_-_Isometric.jpg/1920px-Redeemer_Fortuna_in_space_-_Isometric.jpg.webp'
  },
  'Polar': {
   'above': 'thumb/3/36/Redeemer_Polar_in_space_-_Above.jpg/1920px-Redeemer_Polar_in_space_-_Above.jpg.webp',
   'below': 'thumb/4/46/Redeemer_Polar_in_space_-_Below.jpg/1920px-Redeemer_Polar_in_space_-_Below.jpg.webp',
   'front': 'thumb/b/bf/Redeemer_Polar_in_space_-_Front.jpg/1920px-Redeemer_Polar_in_space_-_Front.jpg.webp',
   'port': 'thumb/e/e4/Redeemer_Polar_in_space_-_Port.jpg/1920px-Redeemer_Polar_in_space_-_Port.jpg.webp',
   'rear': 'thumb/3/34/Redeemer_Polar_in_space_-_Rear.jpg/1920px-Redeemer_Polar_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/7/79/Redeemer_Polar_in_space_-_Isometric.jpg/1920px-Redeemer_Polar_in_space_-_Isometric.jpg.webp'
  },
  'Scrubland': {
   'above': 'thumb/2/25/Redeemer_Scrubland_in_space_-_Above.jpg/1920px-Redeemer_Scrubland_in_space_-_Above.jpg.webp',
   'below': 'thumb/b/b9/Redeemer_Scrubland_in_space_-_Below.jpg/1920px-Redeemer_Scrubland_in_space_-_Below.jpg.webp',
   'front': 'thumb/b/b4/Redeemer_Scrubland_in_space_-_Front.jpg/1920px-Redeemer_Scrubland_in_space_-_Front.jpg.webp',
   'port': 'thumb/c/cd/Redeemer_Scrubland_in_space_-_Port.jpg/1920px-Redeemer_Scrubland_in_space_-_Port.jpg.webp',
   'rear': 'thumb/2/2e/Redeemer_Scrubland_in_space_-_Rear.jpg/1920px-Redeemer_Scrubland_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/0/01/Redeemer_Scrubland_in_space_-_Isometric.jpg/1920px-Redeemer_Scrubland_in_space_-_Isometric.jpg.webp'
  },
  'Seraphim': {
   'above': 'thumb/1/1e/Redeemer_Seraphim_in_space_-_Above.jpg/1920px-Redeemer_Seraphim_in_space_-_Above.jpg.webp',
   'below': 'thumb/5/59/Redeemer_Seraphim_in_space_-_Below.jpg/1920px-Redeemer_Seraphim_in_space_-_Below.jpg.webp',
   'front': 'thumb/6/61/Redeemer_Seraphim_in_space_-_Front.jpg/1920px-Redeemer_Seraphim_in_space_-_Front.jpg.webp',
   'port': 'thumb/a/ad/Redeemer_Seraphim_in_space_-_Port.jpg/1920px-Redeemer_Seraphim_in_space_-_Port.jpg.webp',
   'rear': 'thumb/f/f1/Redeemer_Seraphim_in_space_-_Rear.jpg/1920px-Redeemer_Seraphim_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/5/5b/Redeemer_Seraphim_in_space_-_Isometric.jpg/1920px-Redeemer_Seraphim_in_space_-_Isometric.jpg.webp'
  },
  'Underworld': {
   'above': 'thumb/d/d3/Redeemer_Underworld_in_space_-_Above.jpg/1920px-Redeemer_Underworld_in_space_-_Above.jpg.webp',
   'below': 'thumb/8/85/Redeemer_Underworld_in_space_-_Below.jpg/1920px-Redeemer_Underworld_in_space_-_Below.jpg.webp',
   'front': 'thumb/f/fb/Redeemer_Underworld_in_space_-_Front.jpg/1920px-Redeemer_Underworld_in_space_-_Front.jpg.webp',
   'port': 'thumb/3/31/Redeemer_Underworld_in_space_-_Port.jpg/1920px-Redeemer_Underworld_in_space_-_Port.jpg.webp',
   'rear': 'thumb/2/2a/Redeemer_Underworld_in_space_-_Rear.jpg/1920px-Redeemer_Underworld_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/e/e7/Redeemer_Underworld_in_space_-_Isometric.jpg/1920px-Redeemer_Underworld_in_space_-_Isometric.jpg.webp'
  },
  'Valencia': {
   'above': 'thumb/f/ff/Redeemer_Valencia_in_space_-_Above.jpg/1920px-Redeemer_Valencia_in_space_-_Above.jpg.webp',
   'below': 'thumb/2/20/Redeemer_Valencia_in_space_-_Below.jpg/1920px-Redeemer_Valencia_in_space_-_Below.jpg.webp',
   'front': 'thumb/5/59/Redeemer_Valencia_in_space_-_Front.jpg/1920px-Redeemer_Valencia_in_space_-_Front.jpg.webp',
   'port': 'thumb/7/75/Redeemer_Valencia_in_space_-_Port.jpg/1920px-Redeemer_Valencia_in_space_-_Port.jpg.webp',
   'rear': 'thumb/c/ca/Redeemer_Valencia_in_space_-_Rear.jpg/1920px-Redeemer_Valencia_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/4/45/Redeemer_Valencia_in_space_-_Isometric.jpg/1920px-Redeemer_Valencia_in_space_-_Isometric.jpg.webp'
  }
 },
 'carrack': {
  '': {
   'above': 'thumb/7/73/Carrack_in_space_-_Above.jpg/1920px-Carrack_in_space_-_Above.jpg.webp',
   'below': 'thumb/2/23/Carrack_in_space_-_Below.jpg/1920px-Carrack_in_space_-_Below.jpg.webp',
   'front': 'thumb/5/51/Carrack_in_space_-_Front.jpg/1920px-Carrack_in_space_-_Front.jpg.webp',
   'port': 'thumb/f/f8/Carrack_in_space_-_Port.jpg/1920px-Carrack_in_space_-_Port.jpg.webp',
   'rear': 'thumb/f/ff/Carrack_in_space_-_Rear.jpg/1920px-Carrack_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/c/c6/Carrack_in_space_-_Isometric.jpg/1920px-Carrack_in_space_-_Isometric.jpg.webp'
  },
  'Auspicious_Red': {
   'above': 'thumb/e/e0/Carrack_Auspicious_Red_in_space_-_Above.jpg/1920px-Carrack_Auspicious_Red_in_space_-_Above.jpg.webp',
   'below': 'thumb/b/b9/Carrack_Auspicious_Red_in_space_-_Below.jpg/1920px-Carrack_Auspicious_Red_in_space_-_Below.jpg.webp',
   'front': 'thumb/6/62/Carrack_Auspicious_Red_in_space_-_Front.jpg/1920px-Carrack_Auspicious_Red_in_space_-_Front.jpg.webp',
   'port': 'thumb/7/75/Carrack_Auspicious_Red_in_space_-_Port.jpg/1920px-Carrack_Auspicious_Red_in_space_-_Port.jpg.webp',
   'rear': 'thumb/e/e0/Carrack_Auspicious_Red_in_space_-_Rear.jpg/1920px-Carrack_Auspicious_Red_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/e/e8/Carrack_Auspicious_Red_in_space_-_Isometric.jpg/1920px-Carrack_Auspicious_Red_in_space_-_Isometric.jpg.webp'
  },
  'BIS2950': {
   'above': 'thumb/d/d1/Carrack_BIS2950_in_space_-_Above.jpg/1920px-Carrack_BIS2950_in_space_-_Above.jpg.webp',
   'below': 'thumb/d/d0/Carrack_BIS2950_in_space_-_Below.jpg/1920px-Carrack_BIS2950_in_space_-_Below.jpg.webp',
   'front': 'thumb/9/94/Carrack_BIS2950_in_space_-_Front.jpg/1920px-Carrack_BIS2950_in_space_-_Front.jpg.webp',
   'port': 'thumb/8/83/Carrack_BIS2950_in_space_-_Port.jpg/1920px-Carrack_BIS2950_in_space_-_Port.jpg.webp',
   'rear': 'thumb/6/64/Carrack_BIS2950_in_space_-_Rear.jpg/1920px-Carrack_BIS2950_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/9/9a/Carrack_BIS2950_in_space_-_Isometric.jpg/1920px-Carrack_BIS2950_in_space_-_Isometric.jpg.webp'
  },
  'Expedition': {
   'above': 'thumb/4/4d/Carrack_Expedition_in_space_-_Above.jpg/1920px-Carrack_Expedition_in_space_-_Above.jpg.webp',
   'below': 'thumb/c/c6/Carrack_Expedition_in_space_-_Below.jpg/1920px-Carrack_Expedition_in_space_-_Below.jpg.webp',
   'front': 'thumb/e/e0/Carrack_Expedition_in_space_-_Front.jpg/1920px-Carrack_Expedition_in_space_-_Front.jpg.webp',
   'port': 'thumb/9/9d/Carrack_Expedition_in_space_-_Port.jpg/1920px-Carrack_Expedition_in_space_-_Port.jpg.webp',
   'rear': 'thumb/5/50/Carrack_Expedition_in_space_-_Rear.jpg/1920px-Carrack_Expedition_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/c/ca/Carrack_Expedition_in_space_-_Isometric.jpg/1920px-Carrack_Expedition_in_space_-_Isometric.jpg.webp'
  },
  'Polar': {
   'above': 'thumb/1/1e/Carrack_Polar_in_space_-_Above.jpg/1920px-Carrack_Polar_in_space_-_Above.jpg.webp',
   'below': 'thumb/4/40/Carrack_Polar_in_space_-_Below.jpg/1920px-Carrack_Polar_in_space_-_Below.jpg.webp',
   'front': 'thumb/e/e5/Carrack_Polar_in_space_-_Front.jpg/1920px-Carrack_Polar_in_space_-_Front.jpg.webp',
   'port': 'thumb/e/eb/Carrack_Polar_in_space_-_Port.jpg/1920px-Carrack_Polar_in_space_-_Port.jpg.webp',
   'rear': 'thumb/0/0c/Carrack_Polar_in_space_-_Rear.jpg/1920px-Carrack_Polar_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/0/01/Carrack_Polar_in_space_-_Isometric.jpg/1920px-Carrack_Polar_in_space_-_Isometric.jpg.webp'
  },
  'Purple_Haze': {
   'above': 'thumb/f/ff/Carrack_Purple_Haze_in_space_-_Above.jpg/1920px-Carrack_Purple_Haze_in_space_-_Above.jpg.webp',
   'below': 'thumb/d/d8/Carrack_Purple_Haze_in_space_-_Below.jpg/1920px-Carrack_Purple_Haze_in_space_-_Below.jpg.webp',
   'front': 'thumb/5/5e/Carrack_Purple_Haze_in_space_-_Front.jpg/1920px-Carrack_Purple_Haze_in_space_-_Front.jpg.webp',
   'port': 'thumb/b/bf/Carrack_Purple_Haze_in_space_-_Port.jpg/1920px-Carrack_Purple_Haze_in_space_-_Port.jpg.webp',
   'rear': 'thumb/c/cb/Carrack_Purple_Haze_in_space_-_Rear.jpg/1920px-Carrack_Purple_Haze_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/2/2c/Carrack_Purple_Haze_in_space_-_Isometric.jpg/1920px-Carrack_Purple_Haze_in_space_-_Isometric.jpg.webp'
  },
  'Red_Alert': {
   'above': 'thumb/e/ea/Carrack_Red_Alert_in_space_-_Above.jpg/1920px-Carrack_Red_Alert_in_space_-_Above.jpg.webp',
   'below': 'thumb/d/d2/Carrack_Red_Alert_in_space_-_Below.jpg/1920px-Carrack_Red_Alert_in_space_-_Below.jpg.webp',
   'front': 'thumb/1/17/Carrack_Red_Alert_in_space_-_Front.jpg/1920px-Carrack_Red_Alert_in_space_-_Front.jpg.webp',
   'port': 'thumb/4/42/Carrack_Red_Alert_in_space_-_Port.jpg/1920px-Carrack_Red_Alert_in_space_-_Port.jpg.webp',
   'rear': 'thumb/0/0a/Carrack_Red_Alert_in_space_-_Rear.jpg/1920px-Carrack_Red_Alert_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/e/e5/Carrack_Red_Alert_in_space_-_Isometric.jpg/1920px-Carrack_Red_Alert_in_space_-_Isometric.jpg.webp'
  },
  'Stormbringer': {
   'above': 'thumb/b/b9/Carrack_Stormbringer_in_space_-_Above.jpg/1920px-Carrack_Stormbringer_in_space_-_Above.jpg.webp',
   'below': 'thumb/6/6f/Carrack_Stormbringer_in_space_-_Below.jpg/1920px-Carrack_Stormbringer_in_space_-_Below.jpg.webp',
   'front': 'thumb/e/e9/Carrack_Stormbringer_in_space_-_Front.jpg/1920px-Carrack_Stormbringer_in_space_-_Front.jpg.webp',
   'port': 'thumb/d/d1/Carrack_Stormbringer_in_space_-_Port.jpg/1920px-Carrack_Stormbringer_in_space_-_Port.jpg.webp',
   'rear': 'thumb/e/ec/Carrack_Stormbringer_in_space_-_Rear.jpg/1920px-Carrack_Stormbringer_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/b/bf/Carrack_Stormbringer_in_space_-_Isometric.jpg/1920px-Carrack_Stormbringer_in_space_-_Isometric.jpg.webp'
  }
 },
 'aurora2': {
  '': {
   'above': 'thumb/0/06/Aurora_Mk_II_in_space_-_Above.jpg/1920px-Aurora_Mk_II_in_space_-_Above.jpg.webp',
   'below': 'thumb/f/f8/Aurora_Mk_II_in_space_-_Below.jpg/1920px-Aurora_Mk_II_in_space_-_Below.jpg.webp',
   'front': 'thumb/4/4b/Aurora_Mk_II_in_space_-_Front.jpg/1920px-Aurora_Mk_II_in_space_-_Front.jpg.webp',
   'port': 'thumb/c/cf/Aurora_Mk_II_in_space_-_Port.jpg/1920px-Aurora_Mk_II_in_space_-_Port.jpg.webp',
   'rear': 'thumb/0/09/Aurora_Mk_II_in_space_-_Rear.jpg/1920px-Aurora_Mk_II_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/b/b5/Aurora_Mk_II_in_space_-_Isometric.jpg/1920px-Aurora_Mk_II_in_space_-_Isometric.jpg.webp'
  }
 },
 '600i': {
  '': {
   'above': 'thumb/6/67/600i_in_space_-_Above.jpg/1920px-600i_in_space_-_Above.jpg.webp',
   'below': 'thumb/8/86/600i_in_space_-_Below.jpg/1920px-600i_in_space_-_Below.jpg.webp',
   'front': 'thumb/d/d0/600i_in_space_-_Front.jpg/1920px-600i_in_space_-_Front.jpg.webp',
   'port': 'thumb/f/f0/600i_in_space_-_Port.jpg/1920px-600i_in_space_-_Port.jpg.webp',
   'rear': 'thumb/a/af/600i_in_space_-_Rear.jpg/1920px-600i_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/3/31/600i_in_space_-_Isometric.jpg/1920px-600i_in_space_-_Isometric.jpg.webp'
  },
  'Auspicious_Red_Dog': {
   'above': 'thumb/4/43/600i_Auspicious_Red_Dog_in_space_-_Above.jpg/1920px-600i_Auspicious_Red_Dog_in_space_-_Above.jpg.webp',
   'below': 'thumb/5/57/600i_Auspicious_Red_Dog_in_space_-_Below.jpg/1920px-600i_Auspicious_Red_Dog_in_space_-_Below.jpg.webp',
   'front': 'thumb/5/5c/600i_Auspicious_Red_Dog_in_space_-_Front.jpg/1920px-600i_Auspicious_Red_Dog_in_space_-_Front.jpg.webp',
   'port': 'thumb/4/46/600i_Auspicious_Red_Dog_in_space_-_Port.jpg/1920px-600i_Auspicious_Red_Dog_in_space_-_Port.jpg.webp',
   'rear': 'thumb/9/96/600i_Auspicious_Red_Dog_in_space_-_Rear.jpg/1920px-600i_Auspicious_Red_Dog_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/d/df/600i_Auspicious_Red_Dog_in_space_-_Isometric.jpg/1920px-600i_Auspicious_Red_Dog_in_space_-_Isometric.jpg.webp'
  },
  'Auspicious_Red_Dragon': {
   'above': 'thumb/4/44/600i_Auspicious_Red_Dragon_in_space_-_Above.jpg/1920px-600i_Auspicious_Red_Dragon_in_space_-_Above.jpg.webp',
   'below': 'thumb/f/fc/600i_Auspicious_Red_Dragon_in_space_-_Below.jpg/1920px-600i_Auspicious_Red_Dragon_in_space_-_Below.jpg.webp',
   'front': 'thumb/1/1b/600i_Auspicious_Red_Dragon_in_space_-_Front.jpg/1920px-600i_Auspicious_Red_Dragon_in_space_-_Front.jpg.webp',
   'port': 'thumb/9/9a/600i_Auspicious_Red_Dragon_in_space_-_Port.jpg/1920px-600i_Auspicious_Red_Dragon_in_space_-_Port.jpg.webp',
   'rear': 'thumb/9/9f/600i_Auspicious_Red_Dragon_in_space_-_Rear.jpg/1920px-600i_Auspicious_Red_Dragon_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/4/41/600i_Auspicious_Red_Dragon_in_space_-_Isometric.jpg/1920px-600i_Auspicious_Red_Dragon_in_space_-_Isometric.jpg.webp'
  },
  'BIS2951': {
   'above': 'thumb/6/63/600i_BIS2951_in_space_-_Above.jpg/1920px-600i_BIS2951_in_space_-_Above.jpg.webp',
   'below': 'thumb/6/60/600i_BIS2951_in_space_-_Below.jpg/1920px-600i_BIS2951_in_space_-_Below.jpg.webp',
   'front': 'thumb/c/cf/600i_BIS2951_in_space_-_Front.jpg/1920px-600i_BIS2951_in_space_-_Front.jpg.webp',
   'port': 'thumb/c/cb/600i_BIS2951_in_space_-_Port.jpg/1920px-600i_BIS2951_in_space_-_Port.jpg.webp',
   'rear': 'thumb/1/18/600i_BIS2951_in_space_-_Rear.jpg/1920px-600i_BIS2951_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/6/6c/600i_BIS2951_in_space_-_Isometric.jpg/1920px-600i_BIS2951_in_space_-_Isometric.jpg.webp'
  },
  'BIS2953': {
   'above': 'thumb/5/5d/600i_BIS2953_in_space_-_Above.jpg/1920px-600i_BIS2953_in_space_-_Above.jpg.webp',
   'below': 'thumb/f/fe/600i_BIS2953_in_space_-_Below.jpg/1920px-600i_BIS2953_in_space_-_Below.jpg.webp',
   'front': 'thumb/3/30/600i_BIS2953_in_space_-_Front.jpg/1920px-600i_BIS2953_in_space_-_Front.jpg.webp',
   'port': 'thumb/6/68/600i_BIS2953_in_space_-_Port.jpg/1920px-600i_BIS2953_in_space_-_Port.jpg.webp',
   'rear': 'thumb/8/8e/600i_BIS2953_in_space_-_Rear.jpg/1920px-600i_BIS2953_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/2/20/600i_BIS2953_in_space_-_Isometric.jpg/1920px-600i_BIS2953_in_space_-_Isometric.jpg.webp'
  },
  'Cold_Forge': {
   'above': 'thumb/4/4f/600i_Cold_Forge_in_space_-_Above.jpg/1920px-600i_Cold_Forge_in_space_-_Above.jpg.webp',
   'below': 'thumb/3/30/600i_Cold_Forge_in_space_-_Below.jpg/1920px-600i_Cold_Forge_in_space_-_Below.jpg.webp',
   'front': 'thumb/7/7e/600i_Cold_Forge_in_space_-_Front.jpg/1920px-600i_Cold_Forge_in_space_-_Front.jpg.webp',
   'port': 'thumb/2/21/600i_Cold_Forge_in_space_-_Port.jpg/1920px-600i_Cold_Forge_in_space_-_Port.jpg.webp',
   'rear': 'thumb/c/cc/600i_Cold_Forge_in_space_-_Rear.jpg/1920px-600i_Cold_Forge_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/e/ee/600i_Cold_Forge_in_space_-_Isometric.jpg/1920px-600i_Cold_Forge_in_space_-_Isometric.jpg.webp'
  },
  'Executive': {
   'above': 'thumb/e/e8/600i_Executive_in_space_-_Above.jpg/1920px-600i_Executive_in_space_-_Above.jpg.webp',
   'below': 'thumb/9/90/600i_Executive_in_space_-_Below.jpg/1920px-600i_Executive_in_space_-_Below.jpg.webp',
   'front': 'thumb/2/2c/600i_Executive_in_space_-_Front.jpg/1920px-600i_Executive_in_space_-_Front.jpg.webp',
   'port': 'thumb/4/4b/600i_Executive_in_space_-_Port.jpg/1920px-600i_Executive_in_space_-_Port.jpg.webp',
   'rear': 'thumb/6/66/600i_Executive_in_space_-_Rear.jpg/1920px-600i_Executive_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/8/82/600i_Executive_in_space_-_Isometric.jpg/1920px-600i_Executive_in_space_-_Isometric.jpg.webp'
  },
  'Explorer': {
   'above': 'thumb/6/63/600i_Explorer_in_space_-_Above.jpg/1920px-600i_Explorer_in_space_-_Above.jpg.webp',
   'below': 'thumb/7/7e/600i_Explorer_in_space_-_Below.jpg/1920px-600i_Explorer_in_space_-_Below.jpg.webp',
   'front': 'thumb/1/1d/600i_Explorer_in_space_-_Front.jpg/1920px-600i_Explorer_in_space_-_Front.jpg.webp',
   'port': 'thumb/e/e9/600i_Explorer_in_space_-_Port.jpg/1920px-600i_Explorer_in_space_-_Port.jpg.webp',
   'rear': 'thumb/1/16/600i_Explorer_in_space_-_Rear.jpg/1920px-600i_Explorer_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/d/d3/600i_Explorer_in_space_-_Isometric.jpg/1920px-600i_Explorer_in_space_-_Isometric.jpg.webp'
  },
  'FF': {
   'above': 'thumb/5/5e/600i_FF_in_space_-_Above.jpg/1920px-600i_FF_in_space_-_Above.jpg.webp',
   'below': 'thumb/e/ed/600i_FF_in_space_-_Below.jpg/1920px-600i_FF_in_space_-_Below.jpg.webp',
   'front': 'thumb/b/bf/600i_FF_in_space_-_Front.jpg/1920px-600i_FF_in_space_-_Front.jpg.webp',
   'port': 'thumb/3/3e/600i_FF_in_space_-_Port.jpg/1920px-600i_FF_in_space_-_Port.jpg.webp',
   'rear': 'thumb/5/58/600i_FF_in_space_-_Rear.jpg/1920px-600i_FF_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/b/ba/600i_FF_in_space_-_Isometric.jpg/1920px-600i_FF_in_space_-_Isometric.jpg.webp'
  },
  'Fortuna': {
   'above': 'thumb/b/bd/600i_Fortuna_in_space_-_Above.jpg/1920px-600i_Fortuna_in_space_-_Above.jpg.webp',
   'below': 'thumb/8/87/600i_Fortuna_in_space_-_Below.jpg/1920px-600i_Fortuna_in_space_-_Below.jpg.webp',
   'front': 'thumb/2/23/600i_Fortuna_in_space_-_Front.jpg/1920px-600i_Fortuna_in_space_-_Front.jpg.webp',
   'port': 'thumb/d/d2/600i_Fortuna_in_space_-_Port.jpg/1920px-600i_Fortuna_in_space_-_Port.jpg.webp',
   'rear': 'thumb/d/df/600i_Fortuna_in_space_-_Rear.jpg/1920px-600i_Fortuna_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/5/51/600i_Fortuna_in_space_-_Isometric.jpg/1920px-600i_Fortuna_in_space_-_Isometric.jpg.webp'
  },
  'Sterling': {
   'above': 'thumb/a/a4/600i_Sterling_in_space_-_Above.jpg/1920px-600i_Sterling_in_space_-_Above.jpg.webp',
   'below': 'thumb/7/73/600i_Sterling_in_space_-_Below.jpg/1920px-600i_Sterling_in_space_-_Below.jpg.webp',
   'front': 'thumb/3/3c/600i_Sterling_in_space_-_Front.jpg/1920px-600i_Sterling_in_space_-_Front.jpg.webp',
   'port': 'thumb/9/97/600i_Sterling_in_space_-_Port.jpg/1920px-600i_Sterling_in_space_-_Port.jpg.webp',
   'rear': 'thumb/1/17/600i_Sterling_in_space_-_Rear.jpg/1920px-600i_Sterling_in_space_-_Rear.jpg.webp',
   'isometric': 'thumb/9/99/600i_Sterling_in_space_-_Isometric.jpg/1920px-600i_Sterling_in_space_-_Isometric.jpg.webp'
  }
 },
 'galaxy': {
  '': {
   'above': '7/7a/Galaxy_3D_Concept_-_Above.png',
   'below': 'c/c9/Galaxy_3D_Concept_-_Below.png',
   'front': '2/25/Galaxy_3D_Concept_-_Front.png',
   'rear': 'a/a6/Galaxy_3D_Concept_-_Rear.png'
  }
 },
 'apollo': {
  '': {
   'above': 'thumb/b/bf/Apollo_Triage_3D_model_-_Above.png/1920px-Apollo_Triage_3D_model_-_Above.png.webp',
   'below': 'thumb/4/4f/Apollo_Triage_3D_model_-_Below.png/1920px-Apollo_Triage_3D_model_-_Below.png.webp',
   'front': 'e/e9/Apollo_Triage_3D_model_-_Front.png'
  }
 },
 'apollo-medivac': {
  '': {
   'above': 'thumb/f/f8/Apollo_Medivac_3D_model_-_Above.png/1920px-Apollo_Medivac_3D_model_-_Above.png.webp',
   'below': 'thumb/d/df/Apollo_Medivac_3D_model_-_Below.png/1920px-Apollo_Medivac_3D_model_-_Below.png.webp',
   'front': '4/4f/Apollo_Medivac_3D_model_-_Front.png'
  }
 }
};
