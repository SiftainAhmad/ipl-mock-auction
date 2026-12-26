# Builds public/data/player-stats.json: career T20 numbers for every player in server/players.js.
#
# Source: Cricsheet ball-by-ball data (https://cricsheet.org), Open Data Commons Attribution
# License. Download the men's JSON zip and the people register, then run:
#   python scripts/make-stats.py all_male_json.zip people.csv
# from the repository root. Python 3.10+, standard library only.
#
# For each player it writes three records, counted the way scorecards count them:
#   ipl   Indian Premier League        t20i  men's T20 internationals        t20  every men's T20
# plus ipl_last, the most recent IPL season in the data. The app shows IPL first, then T20I,
# then T20. Super overs are left out. A player is matched to Cricsheet by name and IPL team;
# matches the script cannot settle are listed, and scripts/stats-names.json pins them by hand.
import csv
import json
import re
import sys
import unicodedata
import zipfile
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEAMS = {
    'Chennai Super Kings': 'CSK', 'Delhi Capitals': 'DC', 'Delhi Daredevils': 'DC', 'Gujarat Titans': 'GT',
    'Kolkata Knight Riders': 'KKR', 'Lucknow Super Giants': 'LSG', 'Mumbai Indians': 'MI',
    'Punjab Kings': 'PBKS', 'Kings XI Punjab': 'PBKS', 'Rajasthan Royals': 'RR',
    'Royal Challengers Bangalore': 'RCB', 'Royal Challengers Bengaluru': 'RCB', 'Sunrisers Hyderabad': 'SRH',
}
# Dismissals that do not count to the bowler, and ones that do not end an innings.
NOT_BOWLER = {'run out', 'retired hurt', 'retired out', 'obstructing the field', 'retired not out'}
NOT_OUT = {'retired hurt', 'retired not out'}


def blank():
    return {'m': 0, 'inn': 0, 'runs': 0, 'bf': 0, 'out': 0, 'hs': 0, 'hsno': False, 'f50': 0, 'h100': 0,
            'balls': 0, 'conc': 0, 'w': 0, 'best': (0, 0), 'ct': 0, 'st': 0}


def norm(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z ]+', ' ', s).split()


def read_players():
    text = (ROOT / 'server' / 'players.js').read_text(encoding='utf-8')
    out = []
    for line in text.splitlines():
        if line.count('|') >= 5 and not line.strip().startswith('//'):
            name, role, _base, team = [x.strip() for x in line.split('|')[:4]]
            out.append({'name': name, 'role': role, 'team': team})
    return out


def comps(info):
    """Which records a match counts towards."""
    if info.get('gender') != 'male' or info.get('match_type') not in ('T20', 'IT20'):
        return []
    out = ['t20']
    if info.get('match_type') == 'T20' and info.get('team_type') == 'international':
        out.append('t20i')
    if info.get('event', {}).get('name') == 'Indian Premier League':
        out.append('ipl')
    return out


def build(zip_path):
    stats = defaultdict(lambda: defaultdict(blank))  # person id -> comp -> numbers
    names = defaultdict(set)  # person id -> names used in scorecards
    ipl_teams = defaultdict(lambda: defaultdict(int))  # person id -> (season, team) -> matches
    last_season = '0'
    with zipfile.ZipFile(zip_path) as z:
        for entry in z.namelist():
            if not entry.endswith('.json'):
                continue
            d = json.loads(z.read(entry))
            info = d['info']
            cs = comps(info)
            innings = [i for i in d.get('innings', []) if not i.get('super_over')]
            if not cs or not innings:
                continue  # abandoned without a ball counts for nobody
            reg = info.get('registry', {}).get('people', {})
            season = str(info.get('season', '')).split('/')[0]
            if 'ipl' in cs:
                last_season = max(last_season, season)
            for team, xi in info.get('players', {}).items():
                for n in xi:
                    pid = reg.get(n)
                    if not pid:
                        continue
                    names.get(pid, set()).add(n)
                    for c in cs:
                        stats[pid][c]['m'] += 1
                    if 'ipl' in cs:
                        ipl_teams[pid][(season, TEAMS.get(team, team))] += 1
                        stats[pid][f'ipl{season}']['m'] += 1
            for inn in innings:
                bat = defaultdict(lambda: [0, 0, False])  # runs, balls, out
                bowl = defaultdict(lambda: [0, 0])  # wickets, runs
                for over in inn.get('overs', []):
                    for b in over.get('deliveries', []):
                        ex = b.get('extras', {})
                        s = bat[b['batter']]
                        s[0] += b['runs']['batter']
                        if 'wides' not in ex:
                            s[1] += 1
                        w = bowl[b['bowler']]
                        w[1] += b['runs']['batter'] + ex.get('wides', 0) + ex.get('noballs', 0)
                        legal = 'wides' not in ex and 'noballs' not in ex
                        for c in cs + ([f'ipl{season}'] if 'ipl' in cs else []):
                            if legal:
                                stats[reg.get(b['bowler'])][c]['balls'] += 1
                        for wk in b.get('wickets', []):
                            kind = wk['kind']
                            if kind not in NOT_OUT:
                                bat[wk['player_out']][2] = True
                            if kind not in NOT_BOWLER:
                                w[0] += 1
                            for f in wk.get('fielders', []):
                                fid = reg.get(f.get('name'))
                                if not fid:
                                    continue
                                for c in cs:
                                    if kind == 'stumped':
                                        stats[fid][c]['st'] += 1
                                    elif kind in ('caught', 'caught and bowled'):
                                        stats[fid][c]['ct'] += 1
                        if any(wk['kind'] == 'caught and bowled' and not wk.get('fielders') for wk in b.get('wickets', [])):
                            for c in cs:
                                stats[reg.get(b['bowler'])][c]['ct'] += 1
                keys = cs + ([f'ipl{season}'] if 'ipl' in cs else [])
                for n, (r, bf, out) in bat.items():
                    for c in keys:
                        x = stats[reg.get(n)][c]
                        x['inn'] += 1
                        x['runs'] += r
                        x['bf'] += bf
                        x['out'] += out
                        x['f50'] += 50 <= r < 100
                        x['h100'] += r >= 100
                        if r > x['hs'] or (r == x['hs'] and not out):
                            x['hs'], x['hsno'] = r, not out
                for n, (wk, r) in bowl.items():
                    for c in keys:
                        x = stats[reg.get(n)][c]
                        x['conc'] += r
                        x['w'] += wk
                        if (wk, -r) > (x['best'][0], -x['best'][1]) or x['best'] == (0, 0):
                            x['best'] = (wk, r)
    stats.pop(None, None)
    return stats, names, ipl_teams, last_season


def shape(x):
    """The numbers the app shows. Rates are left out when there is nothing to divide by."""
    if not x or not x['m']:
        return None
    out = {'m': x['m'], 'inn': x['inn'], 'runs': x['runs'], 'hs': f"{x['hs']}{'*' if x['hsno'] else ''}",
           'f50': x['f50'], 'h100': x['h100'], 'w': x['w'], 'ct': x['ct'], 'st': x['st']}
    if x['out']:
        out['avg'] = round(x['runs'] / x['out'], 1)
    if x['bf']:
        out['sr'] = round(x['runs'] * 100 / x['bf'], 1)
    if x['balls']:
        out['overs'] = f"{x['balls'] // 6}.{x['balls'] % 6}" if x['balls'] % 6 else str(x['balls'] // 6)
        out['econ'] = round(x['conc'] * 6 / x['balls'], 2)
        out['best'] = f"{x['best'][0]}/{x['best'][1]}"
    if x['w']:
        out['bavg'] = round(x['conc'] / x['w'], 1)
        out['bsr'] = round(x['balls'] / x['w'], 1)
    return out


def is_initials(tok):
    return tok.isupper() and len(tok) <= 4 and tok.isalpha()


def name_score(ours, theirs):
    """How well a scorecard name fits a full name: 3 the same name (initials aside, so
    'B Sai Sudharsan' fits 'Sai Sudharsan'), 2 same surname and first initial ('RG Sharma' fits
    'Rohit Sharma'), 0 otherwise."""
    words = theirs.split()
    full = [w for w in words if not is_initials(w)]
    if norm(' '.join(full)) == ours or (len(full) >= 2 and set(norm(' '.join(full))) == set(ours)):
        return 3
    if len(words) >= 2 and is_initials(words[0]) and norm(words[-1]) == ours[-1:] and words[0][0].lower() == ours[0][0]:
        return 2
    return 0


def match(players, people, stats, names, ipl_teams, pinned):
    """Picks the Cricsheet person for each player: the best name fit, then the one who played IPL
    for the player's team, then the one with the most IPL games since 2024, then the most T20s.
    Anything close is reported so it can be pinned by hand in scripts/stats-names.json."""
    by_surname = defaultdict(set)
    for pid in stats:
        for n in names.get(pid, set()) | {people.get(pid, '')}:
            for t in norm(n):
                by_surname[t].add(pid)
    found, doubts = {}, []
    for p in players:
        if p['name'] in pinned:
            if pinned[p['name']]:
                found[p['name']] = pinned[p['name']]
            continue
        ours = norm(p['name'])
        cands = set().union(*(by_surname.get(t, set()) for t in ours))

        def score(pid):
            fit = max(name_score(ours, n) for n in names.get(pid, set()) | {people.get(pid, '')} if n)
            seasons = ipl_teams.get(pid, {})
            team = sum(m for (s, t), m in seasons.items() if t == p['team'])
            recent = sum(m for (s, _), m in seasons.items() if s >= '2024')
            return (fit, team > 0, recent, stats[pid]['t20']['m'])

        ranked = sorted((pid for pid in cands if score(pid)[0]), key=score, reverse=True)
        if not ranked:
            doubts.append(f"{p['name']} ({p['team'] or 'no team'}): no match")
            continue
        best = ranked[0]
        found[p['name']] = best
        if len(ranked) > 1 and score(ranked[1])[:3] == score(best)[:3]:
            doubts.append(f"{p['name']}: tie between {sorted(names.get(best, set()))} and {sorted(names.get(ranked[1], set()))}")
        elif score(best)[0] < 3 and not score(best)[1] and not score(best)[2]:
            doubts.append(f"{p['name']} ({p['team'] or 'no team'}): matched {sorted(names.get(best, set()))} by initial, no IPL since 2024")
    return found, doubts


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__ or 'usage: make-stats.py all_male_json.zip people.csv')
    zip_path, people_csv = sys.argv[1:]
    with open(people_csv, encoding='utf-8') as f:
        people = {r['identifier']: r['name'] for r in csv.DictReader(f)}
    pinned_file = ROOT / 'scripts' / 'stats-names.json'
    pinned = json.loads(pinned_file.read_text(encoding='utf-8')) if pinned_file.exists() else {}
    # Cricsheet holds no Afghanistan men's internationals, so these players' T20I and all-T20
    # totals are short; the app hides their T20I record and says why.
    partial = set(pinned.get('_no_internationals', []))
    pinned = {k: v for k, v in pinned.items() if not k.startswith('_')}
    players = read_players()
    import pickle
    cache = Path(zip_path).with_suffix('.cache.pkl')
    if cache.exists() and cache.stat().st_mtime > Path(zip_path).stat().st_mtime:
        stats, names, ipl_teams, last = pickle.loads(cache.read_bytes())
    else:
        stats, names, ipl_teams, last = build(zip_path)
        stats = {k: dict(v) for k, v in stats.items()}
        names, ipl_teams = dict(names), {k: dict(v) for k, v in ipl_teams.items()}
        cache.write_bytes(pickle.dumps((stats, names, ipl_teams, last)))
    found, doubts = match(players, people, stats, names, ipl_teams, pinned)
    out = {}
    for p in players:
        pid = found.get(p['name'])
        if not pid:
            continue
        rec = {k: shape(stats[pid].get(k)) for k in ('ipl', 't20i', 't20')}
        rec['ipl_last'] = shape(stats[pid].get(f'ipl{last}'))
        rec = {k: v for k, v in rec.items() if v}
        if p['name'] in partial:
            rec.pop('t20i', None)
            rec['partial'] = 'Afghanistan internationals are not in the open data'
        if rec:
            rec['cs'] = pid
            out[p['name']] = rec
    doc = {'source': 'Cricsheet (cricsheet.org), ODC-BY', 'through': f'IPL {last}', 'lastSeason': last,
           'built': date.today().isoformat(), 'players': out}
    target = ROOT / 'public' / 'data' / 'player-stats.json'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(doc, separators=(',', ':'), ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'{len(out)} of {len(players)} players have stats, through IPL {last}. Written to {target.relative_to(ROOT)}')
    for name, pid in sorted(found.items()):
        print(f'  {name:32} -> {", ".join(sorted(names.get(pid, set())))}')
    if doubts:
        print('\nCheck these and pin them in scripts/stats-names.json ({"Player Name": "cricsheet id"} or null):')
        for d in doubts:
            print('  ' + d)


if __name__ == '__main__':
    main()
