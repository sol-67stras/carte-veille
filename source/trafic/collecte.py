"""Historique du trafic aérien, à partir de l'archive quotidienne libre d'adsb.lol (licence ODbL).

Chaque jour, adsb.lol publie sur GitHub une archive mondiale (environ 3 Go). Ce script n'en lit que les 48 fichiers
« heatmap » (une position par avion toutes les 10 s), garde la région de la carte, puis écrit :
  stats.json            un résumé par jour et par zone, gardé sans limite de durée
  jours/AAAA-MM-JJ.json les trajectoires simplifiées, gardées GARDE jours

Usage : python3 collecte.py DOSSIER [--jours 7] [--max 3] [--jour AAAA-MM-JJ]
Il ne demande que numpy. Heures en UTC. Il ne refait pas un jour déjà présent dans stats.json.
"""
import argparse, csv, datetime as D, gzip, io, json, os, re, sys, urllib.error, urllib.request
import numpy as np

GARDE = 30
LA0, LA1, LO0, LO1 = 11, 38, 34, 60          # région gardée
PAS = 10                                      # secondes entre deux relevés
MAGIE = 0x0e7f7c9d                            # début de chaque relevé dans les fichiers heatmap
DT = np.dtype([('hex', '<u4'), ('lat', '<i4'), ('lon', '<i4'), ('alt', '<i2'), ('gs', '<i2')])
# Zones d'étude : [nom, lat min, lat max, lon min, lon max]
ZONES = {
    'est': ['Dammam et Bahreïn', 25.3, 28, 48, 50.9],
    'riyad': ['Riyad', 23.3, 26.3, 45, 48],
    'nordouest': ['Tabuk et nord-ouest', 26.5, 29.5, 35.5, 40],
    'koweit': ['Koweït', 28.4, 30.2, 46.5, 49],
    'emirats': ['Qatar et Émirats', 22.5, 26.3, 50.9, 56.6],
    'levant': ['Jordanie, Israël et Palestine', 29.5, 33.3, 34.2, 39],
    'djeddah': ['Djeddah et La Mecque', 20.3, 23.2, 38.2, 41],
    'sud': ['Abha, Jizan et Najran', 16.5, 20, 41.5, 47],
    'yemen': ['Yémen', 12.3, 16.5, 42.5, 53],
    'merrouge': ['Mer Rouge sud', 13, 20, 37, 41.5],
}


class Morceaux(io.RawIOBase):
    """Lit à la suite les morceaux .tar.aa, .tar.ab… d'une archive."""
    def __init__(self, base):
        self.base, self.i, self.f = base, 0, None
        self.suffixes = ['.aa', '.ab', '.ac', '.ad']
        self._ouvre()

    def _ouvre(self):
        try:
            self.f = urllib.request.urlopen(self.base + self.suffixes[self.i], timeout=90)
        except urllib.error.HTTPError as e:
            if self.i == 0 and e.code == 404:      # petite archive, en un seul morceau
                self.suffixes = ['']
                self.f = urllib.request.urlopen(self.base, timeout=90)
            elif e.code == 404:
                self.f = None
            else:
                raise
        self.i += 1

    def lis(self, n):
        out = bytearray()
        while len(out) < n and self.f:
            b = self.f.read(min(n - len(out), 1 << 22))
            if b:
                out += b
            elif self.i < len(self.suffixes):
                self._ouvre()
            else:
                self.f = None
        return bytes(out)


def heatmaps(base):
    """Donne (demi-heure, contenu) pour chaque fichier heatmap de l'archive, et s'arrête au 48e."""
    f, vus = Morceaux(base), 0
    while vus < 48:
        h = f.lis(512)
        if len(h) < 512 or not h[0]:
            return
        nom = h[:100].rstrip(b'\0').decode('utf8', 'replace')
        taille = int(h[124:136].strip(b'\0 ') or b'0', 8)
        plein = (taille + 511) // 512 * 512
        if '/heatmap/' in nom and nom.endswith('.bin.ttf'):
            vus += 1
            yield int(nom.split('/')[-1][:2]), f.lis(plein)[:taille]
        else:
            while plein:
                n = len(f.lis(min(plein, 1 << 22)))
                if not n:
                    return
                plein -= n


def lis_heatmap(brut, minuit):
    """Positions de la région (hex, temps/10 s, lat, lon, alt en centaines de pieds, -1 au sol), indicatifs, avions du monde."""
    d = np.frombuffer(gzip.decompress(brut), dtype=DT)
    m = np.flatnonzero(d['hex'] == MAGIE)
    heure = (d['lat'][m].astype('i8') << 32) + (d['lon'][m].astype('i8') & 0xffffffff)
    rel = np.searchsorted(m, np.arange(len(d)), side='right') - 1
    ok = rel >= 0
    ok[m] = False
    t = ((heure[np.maximum(rel, 0)] - minuit) // (PAS * 1000)).astype('i4')
    info = ok & (d['lat'] >= 1 << 30)
    pos = ok & (np.abs(d['lat']) <= 90_000_000)
    monde = np.unique(d['hex'][pos] & 0xffffff)
    la, lo = d['lat'] / 1e6, d['lon'] / 1e6
    r = pos & (la >= LA0) & (la < LA1) & (lo >= LO0) & (lo < LO1) & (t >= 0) & (t < 8640)
    r &= (d['hex'] >> 24 & 7) == 0             # adresses non OACI (TIS-B…) écartées
    alt = np.where(d['alt'] == -123, -1, np.maximum(0, np.round(d['alt'] / 4)))
    P = np.rec.fromarrays([d['hex'][r] & 0xffffff, t[r], la[r], lo[r], alt[r].astype('i4')], names='hex,t,la,lo,alt')
    ici = np.unique(P.hex)
    k = info & np.isin(d['hex'] & 0xffffff, ici)
    cs = d[k]
    noms = [(int(x['hex']) & 0xffffff, int(tt), re.sub('[^A-Z0-9 -]', '', x.tobytes()[8:].decode('ascii', 'ignore')).strip())
            for x, tt in zip(cs, t[k])]
    return P, noms, monde


def simplifie(t, la, lo, alt):
    """Garde les points utiles : écart de moins d'environ 2,5 km et 1 500 pieds, à vitesse constante entre deux points."""
    n = len(t)
    garde = np.zeros(n, bool)
    garde[[0, -1]] = True
    pile = [(0, n - 1)]
    while pile:
        a, b = pile.pop()
        if b - a < 2:
            continue
        k = (t[a + 1:b] - t[a]) / max(1, t[b] - t[a])
        e = np.maximum(np.hypot(la[a] + k * (la[b] - la[a]) - la[a + 1:b], lo[a] + k * (lo[b] - lo[a]) - lo[a + 1:b]) / .024,
                       np.abs(alt[a] + k * (alt[b] - alt[a]) - alt[a + 1:b]) / 15)
        i = int(np.argmax(e))
        if e[i] > 1:
            garde[a + 1 + i] = True
            pile += [(a, a + 1 + i), (a + 1 + i, b)]
    return garde


def avions():
    """Immatriculation, type et caractère militaire de chaque avion (base Mictronics, reprise par tar1090-db)."""
    u = 'https://raw.githubusercontent.com/wiedehopf/tar1090-db/csv/aircraft.csv.gz'
    try:
        t = gzip.decompress(urllib.request.urlopen(u, timeout=90).read()).decode('utf8', 'replace')
    except Exception as e:
        sys.exit(f'Base des avions illisible : {e}')
    return {int(l[0], 16): (l[1], l[2], 1 if l[3][:1] == '1' else 0) for l in csv.reader(io.StringIO(t), delimiter=';') if len(l) > 3}


def traite(jour, base_avions):
    minuit = int(D.datetime.combine(jour, D.time(), D.timezone.utc).timestamp() * 1000)
    # Un dépôt par année. L'archive du 31 décembre paraît le 1er janvier : elle peut être rangée dans l'année suivante
    ans = [jour.year] + [jour.year + 1] * (jour.month == 12 and jour.day == 31)
    for rep, an in [(r, a) for r in ('prod', 'staging') for a in ans]:
        n = f'v{jour:%Y.%m.%d}-planes-readsb-{rep}-0'
        base = f'https://github.com/adsblol/globe_history_{an}/releases/download/{n}/{n}.tar'
        try:
            R = {h: lis_heatmap(b, minuit) for h, b in heatmaps(base)}
        except (urllib.error.URLError, OSError, EOFError, ValueError) as e:
            print(f'{jour} {rep} {an} : {e}', flush=True)
            continue
        if len(R) >= 44:
            break
        print(f'{jour} {rep} : {len(R)} demi-heures sur 48', flush=True)
    else:
        return None
    R = [R[h] for h in sorted(R)]
    P = np.concatenate([r[0] for r in R]).view(np.recarray)
    P = P[np.lexsort((P.t, P.hex))]
    noms = {}
    for r in R:
        for hx, t, c in r[1]:
            if c:
                noms.setdefault(hx, []).append((t, c))
    monde = len(np.unique(np.concatenate([r[2] for r in R])))
    mil = {h for h in np.unique(P.hex).tolist() if base_avions.get(h, ('', '', 0))[2]}

    # Résumé par zone
    Z = {}
    for k, (_, a, b, c, d) in ZONES.items():
        q = P[(P.la >= a) & (P.la < b) & (P.lo >= c) & (P.lo < d)]
        hx = np.unique(q.hex)
        Z[k] = {'n': len(hx), 'h': round(len(np.unique(q.hex.astype('i8') * 10000 + q.t)) * PAS / 3600, 1),
                'm': sum(1 for h in hx.tolist() if h in mil),
                'c': len(np.unique(q.t // 60)),         # tranches de 10 min avec au moins un avion, sur 144
                'p': [len(np.unique(q.hex[q.t // 360 == i])) for i in range(24)]}
    # Cases de 1° où au moins 3 avions ont été vus : sert à dessiner les zones sans récepteur
    c = np.unique(np.stack([np.floor(P.la).astype('i4') - LA0, np.floor(P.lo).astype('i4') - LO0, P.hex.astype('i4')]), axis=1)
    g = np.zeros((LA1 - LA0, LO1 - LO0), int)
    np.add.at(g, (c[0], c[1]), 1)
    grille = np.packbits((g >= 3).ravel()).tobytes().hex()

    # Trajectoires : un nouveau vol après 20 min sans signal, ou après un saut impossible
    A = []
    for q in np.split(P, np.flatnonzero(np.diff(P.hex)) + 1):
        hx = int(q.hex[0])
        dt = np.diff(q.t)
        saut = np.hypot(np.diff(q.la), np.diff(q.lo)) > .008 * np.maximum(dt, 1) + .1
        vols = []
        for s in np.split(q, np.flatnonzero((dt > 120) | saut) + 1):
            if len(s) < 6:
                continue
            k = simplifie(s.t, s.la, s.lo, s.alt)
            v = np.stack([s.t[k], np.round(s.la[k] * 1000).astype(int), np.round(s.lo[k] * 1000).astype(int), s.alt[k]], 1)
            v[1:] = np.diff(v, axis=0)
            ind = [c for t, c in noms.get(hx, []) if s.t[0] - 30 <= t <= s.t[-1] + 30]
            vols.append([max(set(ind), key=ind.count) if ind else '', v.ravel().tolist()])
        if vols:
            r, ty, m = base_avions.get(hx, ('', '', 0))
            A.append([f'{hx:06x}', r, ty, m, vols])
    return {'w': monde, 's': rep, 'g': grille, 'z': Z}, {'jour': str(jour), 'pas': PAS, 'avions': A}


def ecris(chemin, x):
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin + '.tmp', 'w', encoding='utf8') as f:
        json.dump(x, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(chemin + '.tmp', chemin)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--jours', type=int, default=7, help='nombre de jours passés à vérifier')
    a.add_argument('--max', type=int, default=3, help='nombre de jours à traiter au plus')
    a.add_argument('--jour', action='append', help='traiter ce jour précis')
    a.add_argument('sortie', help='dossier des données')
    o = a.parse_args()
    fs = os.path.join(o.sortie, 'stats.json')
    S = json.load(open(fs, encoding='utf8')) if os.path.exists(fs) else {'jours': {}}
    auj = D.datetime.now(D.timezone.utc).date()
    absents = set(S.get('absents', []))
    J = [D.date.fromisoformat(x) for x in o.jour or []] or \
        [d for d in (auj - D.timedelta(i) for i in range(1, o.jours + 1)) if str(d) not in S['jours'] and str(d) not in absents]
    B = avions() if J else {}
    faits = 0
    for d in J:
        if faits >= o.max:
            break
        r = traite(d, B)
        if not r:
            print(f'{d} : archive absente ou incomplète', flush=True)
            if (auj - d).days > 5:
                absents.add(str(d))             # ne sera plus publiée : inutile de réessayer
            continue
        S['jours'][str(d)] = r[0]
        if (auj - d).days <= GARDE:
            ecris(os.path.join(o.sortie, 'jours', f'{d}.json'), r[1])
        faits += 1
        print(f"{d} : {len(r[1]['avions'])} avions", flush=True)
    dj = os.path.join(o.sortie, 'jours')
    os.makedirs(dj, exist_ok=True)
    for n in os.listdir(dj):
        if n.endswith('.json') and (auj - D.date.fromisoformat(n[:-5])).days > GARDE:
            os.remove(os.path.join(dj, n))
    if faits or absents != set(S.get('absents', [])):
        S['jours'] = dict(sorted(S['jours'].items()))
        ecris(fs, {'source': 'adsb.lol, licence ODbL 1.0', 'region': [LA0, LA1, LO0, LO1], 'zones': ZONES,
                   'trajectoires': sorted(n[:-5] for n in os.listdir(dj) if n.endswith('.json')), 'absents': sorted(absents), 'jours': S['jours']})
    if J and not faits:
        print('Aucun nouveau jour disponible.')


if __name__ == '__main__':
    main()
