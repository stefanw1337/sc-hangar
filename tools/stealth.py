# Makes ext/planner/stealth-data.js: every ship's component ports and the stealthiest component of each kind and size.
# From the game data that scunpacked-data extracts (github.com/StarCitizenWiki/scunpacked-data):
#   python3 tools/stealth.py ships.json ship-items.json 4.10.3-LIVE.13165946 > ext/planner/stealth-data.js
# (the last: the game version the data is from, as scunpacked-data's README gives it)
import json, sys

ships = json.load(open(sys.argv[1], encoding='utf-8'))
items = json.load(open(sys.argv[2], encoding='utf-8'))

# Erkul's names for the kinds of component (its loadout keeps them as "kind")
KINDS = {'PowerPlant': 'powerplant', 'Cooler': 'cooler', 'Shield': 'shield', 'Radar': 'radar', 'QuantumDrive': 'quantumdrive'}
GRADE = {'A': 0, 'B': 1, 'C': 2, 'D': 3}

def bad(cls, name):
    c = cls.lower()
    return not name or 'placeholder' in (name or '').lower() or any(w in c for w in ('test', 'template', 'master_', '_resistgasclouds', 'default'))

# The emission of a component: a power plant's per power segment in use, the others' at full power
def em_of(s):
    e = (s.get('Emission') or {}).get('Em') or {}
    return e.get('PerSegment') if s.get('Type', '').startswith('PowerPlant') else e.get('Maximum')

cand = {}
for i in items:
    k = KINDS.get(i.get('type'))
    s = i.get('stdItem') or {}
    if not k or bad(i['className'], s.get('Name')):
        continue
    em = em_of(s)
    dd = s.get('DescriptionData') or {}
    if em is None or not dd.get('Class') or dd.get('Grade') == 'Bespoke':  # (a ship's own part, not for other ships)
        continue
    cand.setdefault((k, s.get('Size')), []).append({
        'c': i['className'].lower(), 'n': s.get('Name'), 'em': em, 'cl': dd.get('Class') or '', 'g': dd.get('Grade') or '',
        'ir': (s.get('Emission') or {}).get('Ir') or 0})

# For each kind and size: the lowest emission, stealth class first, best grade on a tie
names = {i['className'].lower(): (i.get('stdItem') or {}).get('Name') for i in items}
# the fewest power pips a component runs on (fewer and it is off)
def min_pips(s):
    return ((((s.get('ResourceNetwork') or {}).get('Usage') or {}).get('Power') or {}).get('Minimum')) or 0
mins = {i['className'].lower(): min_pips(i.get('stdItem') or {}) for i in items}
best = {}
for (k, size), lst in cand.items():
    lst.sort(key=lambda x: (x['cl'] != 'Stealth', x['em'], GRADE.get(x['g'], 9)))
    b = lst[0]
    best[f'{k}{size}'] = {'c': b['c'], 'n': b['n'], 'cl': b['cl'], 'g': b['g'], 'm': mins.get(b['c']) or 0}

def ports(loadout, out):
    for it in loadout or []:
        t = it.get('Type') or ''
        path = '/'.join(it.get('Path') or [])
        size = it.get('InstalledSize') or it.get('MaxSize')
        k = KINDS.get(t.split('.')[0])
        cls = (it.get('ClassName') or '').lower()
        if t.startswith('LifeSupport') and path:
            out.append({'p': path, 'k': 'life', 's': size, 'n': names.get(cls) or '', 'm': mins.get(cls) or 0})
        elif it.get('Editable') and path:
            if k:
                out.append({'p': path, 'k': k, 's': size, 'n': names.get(cls) or '', 'm': mins.get(cls) or 0})
            elif t.startswith('WeaponGun'):
                out.append({'p': path, 'k': 'gun', 's': size, 'n': names.get(cls) or ''})
            elif t.startswith('MissileLauncher'):
                out.append({'p': path, 'k': 'missile', 's': size, 'n': names.get(cls) or ''})
                continue  # (its missiles go with it)
        ports(it.get('Loadout'), out)

seen = set()
out_ships = []
for s in ships:
    if not s.get('IsSpaceship'):
        continue
    key = s['ClassName'].lower()
    if key in seen:
        continue
    p = []
    ports(s.get('Loadout'), p)
    if not any(x['k'] == 'powerplant' for x in p):
        continue
    seen.add(key)
    e = s.get('Emission') or {}
    out_ships.append({'k': key, 'n': s['Name'], 'r': s.get('Role') or '', 'em': e.get('EmShields'), 'ir': e.get('IrShields'),
                      'cargo': s.get('Cargo') or 0, 'ports': p})
out_ships.sort(key=lambda x: x['n'].lower())

print('// Made by tools/stealth.py from scunpacked-data (game data). Do not edit by hand.')
print('const STEALTH_DATA = ' + json.dumps({'v': sys.argv[3] if len(sys.argv) > 3 else '', 'best': best, 'ships': out_ships}, ensure_ascii=False, separators=(',', ':')) + ';')
