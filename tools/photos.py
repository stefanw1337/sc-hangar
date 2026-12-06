import hashlib, json
A = ['above','below','front','port','rear','isometric']
def std(pre, paints, png=None):
    png = png or {}
    out = {}
    for p in [''] + paints:
        out[p] = {}
        for a in A:
            if (p, a) in png and png[(p, a)] is None: continue
            ext = png.get((p, a), 'jpg')
            name = f"{pre}{'_' + p if p else ''}_in_space_-_{a.capitalize()}.{ext}"
            out[p][a] = ('t', name)
    return out
D = {
  'retaliator': std('Retaliator', ['Backlash','Calico','Grey','IBlue_Gold','Twilight','Underbrush'], {
      ('Backlash','port'):'png',('Backlash','rear'):'png',('Calico','front'):'png',('Calico','rear'):'png',
      ('IBlue_Gold','front'):'png',('IBlue_Gold','port'):'png',('IBlue_Gold','rear'):'png',
      ('Twilight','front'):'png',('Twilight','port'):'png',('Twilight','rear'):'png',
      ('Underbrush','front'):'png',('Underbrush','port'):'png',('Underbrush','rear'):'png'}),
  'caterpillar': std('Caterpillar', ['BIS_2949','DTH','FF','Ghoulish_Green','IceBreak','Mistwalker','Pirate','Polar','Stormbringer'], {
      ('Ghoulish_Green','port'):'png', ('Polar','rear'):None}),
  'redeemer': std('Redeemer', ['BIS2953','Fortuna','Polar','Scrubland','Seraphim','Underworld','Valencia']),
  'carrack': std('Carrack', ['Auspicious_Red','BIS2950','Expedition','Polar','Purple_Haze','Red_Alert','Stormbringer']),
  'aurora2': std('Aurora_Mk_II', []),
  '600i': std('600i', ['Auspicious_Red_Dog','Auspicious_Red_Dragon','BIS2951','BIS2953','Cold_Forge','Executive','Explorer','FF','Fortuna','Sterling']),
  'galaxy': {'': {a: ('o', f'Galaxy_3D_Concept_-_{a.capitalize()}.png') for a in ['above','below','front','rear']}},
  'apollo': {'': {'above': ('t','Apollo_Triage_3D_model_-_Above.png'), 'below': ('t','Apollo_Triage_3D_model_-_Below.png'), 'front': ('o','Apollo_Triage_3D_model_-_Front.png')}},
  'apollo-medivac': {'': {'above': ('t','Apollo_Medivac_3D_model_-_Above.png'), 'below': ('t','Apollo_Medivac_3D_model_-_Below.png'), 'front': ('o','Apollo_Medivac_3D_model_-_Front.png')}},
}
def path(kind, name):
    h = hashlib.md5(name.encode()).hexdigest()
    base = f"{h[0]}/{h[:2]}/{name}"
    return f"thumb/{base}/1920px-{name}.webp" if kind == 't' else base
out = {sid: {p: {a: path(*v) for a, v in angles.items()} for p, angles in paints.items()} for sid, paints in D.items()}
# checks against the wiki's own paths
assert out['retaliator']['']['above'].startswith('thumb/e/ed/'), out['retaliator']['']['above']
assert out['caterpillar']['']['above'].startswith('thumb/3/3a/')
assert out['galaxy']['']['below'] == 'c/c9/Galaxy_3D_Concept_-_Below.png'
assert out['600i']['Sterling']['rear'].startswith('thumb/1/17/')
assert out['retaliator']['Underbrush']['port'].startswith('thumb/d/db/')
lines = ["// The ships' pictures on the Star Citizen Wiki, from every side and in every paint the wiki has them in (made by",
         "// tools/photos.py from the wiki's file list): ship id -> paint ('' = standard) -> side -> path under media.starcitizen.tools",
         "'use strict';", "// eslint-disable-next-line no-unused-vars",
         "const PHOTO_SETS = " + json.dumps(out, indent=1).replace('"', "'") + ";", ""]
open('/tmp/gen/photo-sets.js','w').write("\n".join(lines))
print(sum(len(a) for p in out.values() for a in p.values()))
