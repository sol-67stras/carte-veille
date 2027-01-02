#!/usr/bin/env python3
"""Veille automatique : relève les titres de presse, reconnaît le lieu et le type, écrit un fichier par jour.
Usage : python3 collecte.py DOSSIER [--heures 48] [--modeles DOSSIER_TRADUCTION]
Ne garde que le titre, le lien, la source et la date. Aucun texte d'article n'est repris. Voir VEILLE.md."""
import argparse, concurrent.futures as cf, csv, datetime as dt, email.utils, hashlib, html, io, json, os, re, subprocess, sys, unicodedata
import urllib.error, urllib.request, xml.etree.ElementTree as ET, zipfile

ICI = os.path.dirname(os.path.abspath(__file__))
GDELT = 'https://storage.googleapis.com/data.gdeltproject.org/gdeltv2/'
UTC, YEMEN = dt.timezone.utc, dt.timezone(dt.timedelta(hours=3))
LANGUES = {'eng': 'en', 'fra': 'fr', 'ara': 'ar'}
FMT = '%Y%m%d%H%M%S'


def plat(s):
    """Minuscules, sans accents ni voyelles arabes, alefs unifiés."""
    s = unicodedata.normalize('NFKD', s.replace('’', "'").replace('‘', "'").replace('ʿ', "'").replace('ـ', ''))
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r'\s+', ' ', re.sub('[أإآٱ]', 'ا', s)).strip()


# ───── Lieux
class Lieu:
    def __init__(self, l):
        self.nom, la, lo, self.pays, self.niv, var = [x.strip() for x in l.split('|')]
        self.lat, self.lon = float(la), float(lo)
        self.surs, self.ambigus = [], []
        for v in var.split(','):
            (self.ambigus if v.endswith('?') else self.surs).append(plat(v.rstrip('?')))


def motif(mots):
    lat = [re.escape(m) for m in mots if not re.search('[\u0600-\u06ff]', m)]
    ar = [re.escape(m) for m in mots if re.search('[\u0600-\u06ff]', m)]
    p = []
    if lat: p.append(r"(?<![\w'-])(?:%s)(?!\w)" % '|'.join(sorted(lat, key=len, reverse=True)))
    if ar: p.append(r'(?<!\w)[وف]?[بلك]?(?:%s)(?!\w)' % '|'.join(sorted(ar, key=len, reverse=True)))
    return '|'.join(p)


LIEUX = [Lieu(l) for l in open(ICI + '/lieux.txt', encoding='utf8') if l.strip() and l[0] != '#']
VAR = {}
for _l in LIEUX:
    for _v in _l.surs: VAR[_v] = (_l, False)
    for _v in _l.ambigus: VAR.setdefault(_v, (_l, True))
RE_LIEU = re.compile(motif(VAR))
RE_REGION = re.compile(motif([v for l in LIEUX for v in l.surs]))
RE_VERS = re.compile(r"(?:\b(?:in|on|at|near|over|towards?|against|targets?|targeting|hits?|hitting|struck|strikes|into|au|en|a|sur|contre|vers|pres de|vise|visant)(?: the| la| l'| le)?\s*|(?:في|على|باتجاه|تجاه|نحو|صوب|ضد|ب)\s*)$")
RANG = {'v': 0, 'r': 1, 'c': 2, 'p': 3}


def trouve_lieux(t):
    """Lieux cités dans un titre déjà aplati, du plus précis au plus vague."""
    region, out, vises = bool(RE_REGION.search(t)), [], set()
    for m in RE_LIEU.finditer(t):
        x = m.group()
        r = VAR.get(x) or VAR.get(x[1:]) or VAR.get(x[2:])
        if r and (region or not r[1]) and r[0] not in out: out.append(r[0])
        # « strike in Yemen », « باتجاه السعودية » : le lieu visé passe avant celui qui agit
        if r and r[0] in out and RE_VERS.search(t[:m.start()] + ('ب' if re.match('[وف]?ب', x) and x not in VAR else '')): vises.add(r[0].nom)
    return sorted(out, key=lambda l: (RANG[l.niv], l.nom not in vises))


# ───── Types : la première règle qui correspond l'emporte
ATTAQUE = r"attack|strik|struck|\bhit|target|missile|drone|seiz|hijack|board|explo|fired|attaqu|frapp|touch|vis[ée]|هجوم|استهد|قصف|احتجاز|صاروخ|اصاب|تفجير|قرصن"
TYPES = [(k, re.compile(r)) for k, r in [
    ('coupure', r"blackout|power (?:outage|cut)|internet (?:outage|cut|disrupt)|panne d'(?:electricite|internet)|coupure|انقطاع (?:ال)?(?:كهرباء|انترنت|تيار)"),
    ('drone', r"\bdrones?\b|\buavs?\b|\bطائر\w* (?:ال)?مسير|درون|(?=.*(?:حوثي|اعترا?ض|يعترض|تدمير|يدمر|اسقاط|استهد|اطلق))(?!.*(?:جماهيري|حاشد|مليوني)).*\b(?:ال|ب|و)*مسير(?:ة|ات|تين)\b"),
    ('missile', r"missile|ballistic|صاروخ|صواريخ"),
    ('attentat', r"car bomb|suicide bomb|assassinat|ambush|landmine|\bmines?\b|\bied\b|gunm[ae]n|attentat|embuscade|اغتيال|كمين|مفخخة|عبوة ناسفة|لغم|الغام|مسلحو"),
    ('aerien', r"air ?-?strikes?|air raids?|air war|warplane|fighter jet|bomb(?:s|ed|ing|ard\w*)?\b|\bstrikes?\b|\bstruck\b|\bfrapp(?:e|es|ent)\b|raids? aerien|bombard|غارة|غارات|غاراته|قصف جوي|الطيران|مقاتلات"),
    ('artillerie', r"shell(?:ing|ed|s)\b|artillery|rockets?\b|mortar|\bobus\b|roquette|قصف|مدفعي|هاون|كاتيوشا"),
    ('combat', r"clash|fighting|\bbattles?\b|offensive|front ?-?lines?|\bcombats?\b|affrontement|\battack|\battaqu|\bwar\b|\bguerre\b|\bkill|\btue|اشتباك|معارك|معركة|جبهة|جبهات|هجوم|هجمات|استهد|يستهدف|تستهدف|ضربات|ضربة|اعتداء|مواجهات|مقتل|قتلى|استشهاد|قناص|تصعيد|حرب|\bhits?\b|\btarget(?:s|ed|ing)\b|escalat"),
    ('mouvement', r"\btroops?\b|deploy|reinforce|warship|carrier|military (?:build|buildup)|mobili[sz]|deploie|renforts|تعزيزات|انتشار|حشود|تحشيد|قوات"),
    ('explosion', r"explo[sd]|\bblasts?\b|انفجار|انفجارات"),
    ('accident', r"\bfires?\b|\bblaze|crash|capsiz|shipwreck|floods?\b|incendie|naufrage|inondation|حريق|حرائق|غرق|سيول|تحطم"),
    ('manif', r"protest|\brall(?:y|ies)\b|demonstrat|manifest(?:ation|ant)|احتجاج|مظاهر|تظاهر|وقفة|مسيرات? (?:ال)?(?:جماهيري|حاشد|مليوني|شعبي)"),
    ('politique', r"minist|talks?\b|summit|agreement|\bdeal\b|truce|cease-?fire|peace|envoy|\bu\.?n\.?\b|united nations|security council|sanction|condemn|diplom|ambassador|president|crown prince|\bmbs\b|bin salman|foreign|treaty|\bpacts?\b|mediat|negotiat|prisoner|hostage|detain|government|blockade|siege|\baid\b|humanitarian|famine|sommet|accord|treve|cessez-le-feu|\bpaix\b|\bonu\b|sanctions|condamn|ambassad|prince heritier|pourparlers|negociation|mediation|otage|gouvernement|blocus|famine|وزير|وزارة|مباحثات|محادثات|قمة|اتفاق|هدنة|وقف اطلاق|السلام|المبعوث|الامم المتحدة|مجلس الامن|عقوبات|يدين|تدين|ادان|سفير|رئيس|ولي العهد|مفاوضات|وساطة|اسرى|مختطف|الحكومة|مجلس القيادة|حصار|مساعدات|انساني|الانتقالي"),
]]
RE_ATT, RE_NAVIRE = re.compile(ATTAQUE), re.compile(r"\bships?\b|vessel|tanker|cargo ship|freighter|navires?\b|petrolier|سفينة|سفن|ناقلة|ناقلات")
RE_INTER = re.compile(r"intercept|shoots? down|shot down|\bdowns?\b.{0,30}(?:missile|drone)|(?:missile|drone)s? downed|foil|thwart|abat|اعتراض|يعترض|تعترض|اعترض|اسقاط|احباط|تدمير .{0,15}(?:مسير|صاروخ)")
RE_REV = re.compile(r"\bclaims?\b|claimed|says? (?:it|they) (?:hit|struck|target)|revendiqu|affirm\w+ avoir|تتبنى|يتبنى|يعلنون استهداف|يعلن استهداف|تعلن استهداف|المسؤولية")
HORS = re.compile(r"football|soccer|\bleague\b|\bcup\b|\bmatch(?:es)?\b|ronaldo|benzema|al[- ]nassr|al[- ]hilal|al[- ]ittihad|al[- ]ahli|\bgoals?\b|striker|formula 1|\bf1\b|grand prix|boxing|\bwwe\b|\bgolf\b|tennis|esports|dakar|riyadh season|horoscope|recipe|\bfilm festival|fashion|\bipo\b|share price|gold price|exchange rate|\bligue\b|mercato|\bbuteur|prix de l'or|market (?:size|report|forecast)|دوري|مباراة|مباريات|كاس ال|لاعب|المنتخب|كرة القدم|روشن|النصر السعودي|الهلال السعودي|موسم الرياض|اسعار الذهب|سعر الذهب|اسعار الصرف|سعر الصرف|سعر الريال|مواقيت الصلاة|درجات الحرارة|حالة الطقس|الابراج|سعر الدولار|اسعار العملات|مسلسل|فنان")


RE_REACTION = re.compile(r"condemn|denounce|solidarity|condamn|denonce|solidarite|\b(?:ي|ت)?دين\b|ادان|تدين|يدين|تندد|يندد|تنديد|تضامن|يستنكر|تستنكر")


def classe(t):
    if RE_REACTION.search(t): return 'politique'  # la réaction à une attaque n'est pas une attaque de plus
    if RE_NAVIRE.search(t) and RE_ATT.search(t): return 'navire'
    return next((k for k, r in TYPES if r.search(t)), 'autre')


def dit(t):
    return 'interceptee' if RE_INTER.search(t) else 'revendiquee' if RE_REV.search(t) else ''


def nettoie(t):
    t = re.sub(r'\s+', ' ', html.unescape(html.unescape(t or ''))).strip()
    # Nom du site ajouté au titre de la page : « Titre | Site », « Site | Titre », « Titre - Site »
    if re.search('â€|Ã.|Ø.Ø|Ù.Ø', t):
        try: t = t.encode('cp1252').decode('utf8')
        except UnicodeError: t = t.replace(' â€™', "'").replace('â€™', "'")
    p = re.split(r'\s+[|»]\s+', t)
    if len(p) > 1: t = max(p, key=len)
    q = re.split(r'\s+[-–—]\s+', t)
    if len(q) > 1 and len(q[-1]) <= 32 and len(' - '.join(q[:-1])) >= 25: t = ' - '.join(q[:-1])
    return t[:260]


def info(titre, url, source, quand, langue, corps=(), force_pays=None):
    """Une information, ou None si le titre ne concerne pas la région."""
    titre = nettoie(titre)
    if len(titre) < 18 or not re.match(r'https?://', url or ''): return None
    p = plat(titre)
    if HORS.search(p): return None
    ls = trouve_lieux(p)
    if not ls and force_pays: ls = [force_pays]
    if not ls: return None
    y = classe(p)
    yemen = any(l.pays == 'YE' for l in ls)
    if y == 'autre' and not (yemen and ls[0].niv != 'p'): return None
    l, prec = ls[0], 'pays' if ls[0].niv == 'p' else 'titre'
    # Pas de localité dans le titre : première localité connue citée dans l'article (donnée GDELT), signalée comme déduite
    if prec == 'pays':
        for c in sorted(corps, key=lambda c: RANG[c.niv]):
            if c.pays == l.pays and c.niv in 'vr': l, prec = c, 'article'; break
    return dict(t=titre, u=url[:1000], s=source[:60], q=quand.astimezone(UTC).strftime('%Y-%m-%dT%H:%MZ'), l=l.nom, la=l.lat, lo=l.lon, p=prec, y=y, v=dit(p), g=langue)


# ───── Sources
def lire(url, delai=60):
    r = urllib.request.Request(url, headers={'User-Agent': 'carte-veille/1.0 (lecteur de flux)'})
    with urllib.request.urlopen(r, timeout=delai) as f: return f.read()


def gkg(nom, debut):
    """Un quart d'heure de presse mondiale vu par GDELT. None si le fichier n'est pas encore publié."""
    try: z = zipfile.ZipFile(io.BytesIO(lire(GDELT + nom, 120)))
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise
    out = []
    with z.open(z.namelist()[0]) as f:
        for brut in f:
            c = brut.decode('utf8', 'replace').rstrip('\n').split('\t')
            if len(c) < 27 or c[2] != '1': continue
            m = re.search(r'srclc:(\w+)', c[25])
            lg = LANGUES.get(m.group(1) if m else 'eng')
            t = lg and re.search(r'<PAGE_TITLE>(.*?)</PAGE_TITLE>', c[26])
            if not t: continue
            q = dt.datetime.strptime(c[1], FMT).replace(tzinfo=UTC)
            m = re.search(r'<PAGE_PRECISEPUBTIMESTAMP>(\d{14})<', c[26])
            if m:
                try: q = min(q, dt.datetime.strptime(m.group(1), FMT).replace(tzinfo=UTC))
                except ValueError: pass
            if q < debut: continue
            corps = []
            for x in sorted((x.split('#') for x in c[10].split(';') if x.count('#') >= 8), key=lambda x: int(x[8]) if x[8].isdigit() else 0):
                if x[0] == '4' and x[2] in ('YM', 'SA'):
                    r = VAR.get(plat(x[1].split(',')[0]))
                    if r and r[0] not in corps: corps.append(r[0])
            i = info(t.group(1), c[4], c[3], q, lg, corps)
            if i: out.append(i)
    return out


def flux(f, debut):
    """Un flux RSS ou Atom proposé par un éditeur."""
    out, pays = [], next((l for l in LIEUX if l.nom == f.get('pays')), None)
    for n in ET.fromstring(lire(f['url'], 30)).iter():
        if n.tag.split('}')[-1] not in ('item', 'entry'): continue
        v = {}
        for x in n:
            k = x.tag.split('}')[-1]
            v.setdefault(k, (x.text or '').strip() or x.get('href') or '')
        d = v.get('pubDate') or v.get('date') or v.get('published') or v.get('updated') or ''
        try: q = email.utils.parsedate_to_datetime(d)
        except (ValueError, TypeError):
            try: q = dt.datetime.fromisoformat(d.replace('Z', '+00:00'))
            except ValueError: continue
        if q.tzinfo is None: q = q.replace(tzinfo=UTC)
        q = min(q, dt.datetime.now(UTC))
        if q < debut: continue
        i = info(v.get('title', ''), v.get('link', ''), f['nom'], q, f.get('langue', 'en'), (), pays)
        if i: out.append(i)
    return out


def ucdp(p):
    """Événements vérifiés par l'université d'Uppsala (candidats, CC BY 4.0), avec environ un mois de retard. Écrit p si une version est parue."""
    base = 'https://ucdp.uu.se/downloads/'
    noms = set(re.findall(r'candidateged/(GEDEvent_v(\d+)_[\d_]+\.csv)', lire(base).decode('utf8', 'replace')))
    if not noms: raise ValueError('aucun fichier trouvé sur la page UCDP')
    an = max(int(a) for _, a in noms); noms = sorted(n for n, a in noms if int(a) == an)
    ancien = json.load(open(p, encoding='utf8')) if os.path.exists(p) else {}
    if ancien.get('versions') == noms: return len(ancien['ev'])
    # La page UCDP ne propose que l'année en cours : les événements des années précédentes sont gardés
    ev, neufs = {e['id']: e for e in ancien.get('ev', []) if e['d'] < f'20{an}'}, 0
    for n in noms:
        for x in csv.DictReader(io.StringIO(lire(base + 'candidateged/' + n, 120).decode('utf-8-sig'))):
            if x['country'] not in ('Yemen (North Yemen)', 'Yemen', 'Saudi Arabia'): continue
            neufs += 1
            ev[x['id']] = dict(id=x['id'], d=x['date_start'][:10], f=x['date_end'][:10], l=x['where_coordinates'][:80], la=round(float(x['latitude']), 4), lo=round(float(x['longitude']), 4),
                               p=int(x['where_prec']), a=x['side_a'][:90], b=x['side_b'][:90], m=int(x['best']), mi=int(x['low']), ma=int(x['high']), s=x['source_office'][:80], t=x['source_headline'][:260])
    if not neufs: raise ValueError('aucun événement UCDP pour la région')
    ecrit(p, dict(versions=noms, ev=sorted(ev.values(), key=lambda e: e['d'])))
    return len(ev)


# ───── Rangement
cle = lambda t: re.sub(r'\W+', '', plat(t))[:90]
jour = lambda i: dt.datetime.fromisoformat(i['q'].replace('Z', '+00:00')).astimezone(YEMEN).strftime('%Y-%m-%d')


def fusionne(liste, nouveaux):
    """Une dépêche reprise mot pour mot par plusieurs sites ne compte qu'une fois ; les autres liens sont gardés dans « a »."""
    par, urls = {cle(i['t']): i for i in liste}, {i['u'] for i in liste} | {a[1] for i in liste for a in i.get('a', [])}
    n = 0
    for i in sorted(nouveaux, key=lambda i: i['q']):
        if i['u'] in urls: continue
        urls.add(i['u']); k = cle(i['t']); o = par.get(k)
        if o:
            a = o.setdefault('a', [])
            if i['s'] != o['s'] and all(x[0] != i['s'] for x in a):
                o['n'] = o.get('n', 0) + 1
                if len(a) < 8: a.append([i['s'], i['u']])
            if not a: del o['a']
        else:
            i['id'] = hashlib.sha1(k.encode()).hexdigest()[:12]
            par[k] = i; liste.append(i); n += 1
    return n


def ecrit(p, o):
    with open(p + '.tmp', 'w', encoding='utf8') as f: json.dump(o, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(p + '.tmp', p)


# ───── Traduction
def corrige(t, f):
    """Reprend les erreurs régulières du modèle : graphies de « Houthi » et de Taëz, « strike » pris pour une grève, Aden pris pour l'Éden."""
    f = re.sub(r'\b([Hh])[ou]+b?t+h?(i|ie|iet+e|ienne|ée|é)(s?)\b', lambda m: m[1] + 'outhi' + ('' if m[2] in 'ié' else 'e') + m[3], f)
    f = re.sub(r"\bTa['’]?[iï]z+\b", 'Taëz', f)
    p = plat(t)
    if not re.search(r'اضراب|مضرب|worker|union|hunger|teacher|doctor|staff|walkout|general strike', p):
        f = re.sub(r'\ben grève (?=sur|contre)', 'dans une frappe ', f)
        for a, b in (('grève', 'frappe'), ('Grève', 'Frappe')): f = f.replace(a, b)
    if re.search(r'\baden\b|عدن', p): f = re.sub(r'\b[EÉ]den\b', 'Aden', f)
    return re.sub(r'\s+', ' ', f).strip()[:400]


def traduit(dossier, modeles, maxi=3000):
    """Ajoute le titre français (champ « f ») aux titres arabes et anglais qui n'en ont pas, du jour le plus récent au plus ancien. Le titre original est gardé."""
    fichiers, lot = {}, []
    for n in sorted((n for n in os.listdir(dossier) if re.fullmatch(r'\d{4}-\d\d-\d\d\.json', n)), reverse=True):
        p = os.path.join(dossier, n); l = json.load(open(p, encoding='utf8'))
        x = [i for i in l if i['g'] in ('ar', 'en') and 'f' not in i][:maxi - len(lot)]
        if x: fichiers[p] = l; lot += x
    if not lot: return 0
    r = subprocess.run(['node', os.path.join(ICI, 'traduire.mjs'), modeles], input=json.dumps([dict(g=i['g'], t=i['t']) for i in lot]), stdout=subprocess.PIPE, encoding='utf8', timeout=600, check=True)
    fr = json.loads(r.stdout)
    if len(fr) != len(lot): raise ValueError('nombre de traductions inattendu')
    n = 0
    for i, f in zip(lot, fr):
        f = corrige(i['t'], f)
        # Une traduction vide ou démesurée est notée vide : la carte montre alors le titre original
        i['f'] = f if len(f) <= 3 * len(i['t']) + 20 else ''
        n += bool(i['f'])
    for p, l in fichiers.items(): ecrit(p, l)
    return n


def main():
    a = argparse.ArgumentParser(); a.add_argument('dossier'); a.add_argument('--heures', type=int, default=48); a.add_argument('--sans-flux', action='store_true'); a.add_argument('--modeles')
    a = a.parse_args(); os.makedirs(a.dossier, exist_ok=True)
    pj = os.path.join(a.dossier, 'index.json')
    etat = json.load(open(pj, encoding='utf8')) if os.path.exists(pj) else {}
    now = dt.datetime.now(UTC)
    # Depuis minuit (heure du Yémen) de la veille à la première collecte ; ensuite, on reprend où l'on s'était arrêté
    plancher = now - dt.timedelta(hours=a.heures)
    quart = lambda t: t.replace(minute=t.minute // 15 * 15, second=0, microsecond=0)
    faits = set(etat.get('faits', [])); t, noms = quart(plancher), []
    while t <= now:
        for suf in ('.gkg.csv.zip', '.translation.gkg.csv.zip'):
            n = t.strftime(FMT) + suf
            if n not in faits: noms.append(n)
        t += dt.timedelta(minutes=15)
    debut = plancher - dt.timedelta(hours=1)
    recus, bilan, erreurs = [], {}, []
    # Plusieurs processus : le tri des lignes occupe surtout le processeur
    with cf.ProcessPoolExecutor(min(8, (os.cpu_count() or 2) * 2)) as ex:
        fs = {ex.submit(gkg, n, debut): n for n in noms}
        for f in cf.as_completed(fs):
            try: r = f.result()
            except Exception as e: erreurs.append(f'{fs[f]} : {e!r}'); continue
            if r is not None: faits.add(fs[f]); recus += r
    bilan['GDELT'] = len(recus)
    if not a.sans_flux:
        F = json.load(open(ICI + '/flux.json', encoding='utf8'))
        with cf.ThreadPoolExecutor(12) as ex:
            fs = {ex.submit(flux, f, debut): f['nom'] for f in F}
            for f in cf.as_completed(fs):
                try: r = f.result(); recus += r; bilan[fs[f]] = bilan.get(fs[f], 0) + len(r)
                except Exception as e: erreurs.append(f'{fs[f]} : {e!r}'); bilan.setdefault(fs[f], -1)
        try: bilan['UCDP'] = ucdp(os.path.join(a.dossier, 'ucdp.json'))
        except Exception as e: erreurs.append(f'UCDP : {e!r}'); bilan['UCDP'] = -1
    par = {}
    for i in recus: par.setdefault(jour(i), []).append(i)
    neufs = 0
    for j, xs in par.items():
        p = os.path.join(a.dossier, j + '.json'); l = json.load(open(p, encoding='utf8')) if os.path.exists(p) else []
        neufs += fusionne(l, xs); l.sort(key=lambda i: i['q'], reverse=True); ecrit(p, l)
    # Sans traduction, les titres sont publiés en langue d'origine ; ils seront traduits au relevé suivant
    if a.modeles:
        try: bilan['Traduction'] = traduit(a.dossier, a.modeles)
        except Exception as e: erreurs.append(f'Traduction : {e!r}'); bilan['Traduction'] = -1
    jours = {f[:-5]: len(json.load(open(os.path.join(a.dossier, f), encoding='utf8'))) for f in sorted(os.listdir(a.dossier)) if re.fullmatch(r'\d{4}-\d\d-\d\d\.json', f)}
    lim = (now - dt.timedelta(hours=a.heures + 1)).strftime(FMT)
    ecrit(pj, dict(maj=now.strftime('%Y-%m-%dT%H:%MZ'), jours=jours, sources=bilan, faits=sorted(n for n in faits if n[:14] >= lim)))
    print(f'{len(noms)} fichiers GDELT demandés, {len(recus)} titres retenus, {neufs} nouveaux. Jours : {jours}')
    print('Sources :', bilan); [print('Échec :', e) for e in erreurs[:40]]
    if noms and not recus and len(erreurs) >= len(noms): sys.exit(1)


if __name__ == '__main__': main()
