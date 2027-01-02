# Veille automatique

`veille/collecte.py` relève les titres de presse, `src/veille.js` les affiche. Tests : `python3 build.py DOSSIER && cd test && node ve.js`.

**Principe :** un titre n'est pas un événement. Les pastilles comptent des titres à trier. Seuls les événements validés dans le formulaire entrent dans la base et dans les statistiques. Un titre est « trié » quand son lien figure dans les sources d'un événement, ou quand il a été écarté. Les titres non triés des 31 derniers jours restent comptés dans le panneau, même hors de la période affichée.

**Fonctionnement :** `.github/workflows/veille.yml` lance la collecte toutes les heures. Les fichiers vont dans la branche `veille-donnees` : `index.json` (dernier relevé, nombre de titres par jour) et un fichier `AAAA-MM-JJ.json` par jour (heure du Yémen). La collecte ajoute des titres et n'efface aucun jour : il n'y a pas de durée de conservation. GitHub peut retarder un relevé, et suspend les tâches planifiées d'un dépôt resté 60 jours sans activité.

**Source :** [GDELT](https://www.gdeltproject.org/), fichiers GKG 2.1 publiés tous les quarts d'heure, titres en arabe, anglais et français. `veille/flux.json` accepte aussi des flux RSS (`nom`, `url`, `langue`, `pays`).

**Traduction :** `veille/traduire.mjs` traduit les titres arabes et anglais en français pendant le relevé, avec les [modèles libres de Firefox](https://github.com/mozilla/translations) (Mozilla, MPL 2.0) et le moteur [Bergamot](https://github.com/browsermt/bergamot-translator) (MPL 2.0). Tout se passe sur la machine de GitHub : ni compte, ni clé, ni service payant. L'arabe passe par l'anglais. Les fichiers (environ 75 Mo) sont téléchargés au premier relevé, contrôlés par empreinte, puis gardés en cache. `corrige()` dans `collecte.py` reprend les erreurs régulières. Si la traduction échoue, les titres paraissent en langue d'origine et sont traduits au relevé suivant. Pour tout retraduire, retirer le champ `f` des fichiers de jour. Essai local : `collecte.py DOSSIER --modeles DOSSIER_MODELES` (Node 22).

**UCDP :** `ucdp.json` reprend les événements candidats de l'année pour le Yémen et l'Arabie saoudite ([CC BY 4.0](https://ucdp.uu.se/downloads/), Hegre, Croicu, Eck et Högbladh, 2020), affichés par `src/ucdp.js`. Une nouvelle version paraît chaque mois.

**Non branchés :** UKMTO refuse la lecture automatique. Le `robots.txt` de ReliefWeb exclut ses flux RSS des robots : passer par son API, qui demande un nom d'application approuvé.

**Ce qui est gardé :** titre, lien, site et date. Jamais le texte des articles. Ne pas ajouter de données d'ACLED ou de l'INSS sans leur accord. L'INSS autorise l'affichage de sa carte avec mention (accord écrit du 31/12/2026), mais ne partage pas ses données : montrer sa carte ou ses images, sans en extraire les tracés (voir `inss/LISEZMOI.md`).

| Champ | Contenu |
|---|---|
| `id`, `t`, `u`, `s`, `g` | Identifiant, titre, lien, site, langue |
| `f` | Titre traduit en français par la machine ; absent si le titre est français ou pas encore traduit, vide si la traduction est inutilisable |
| `q` | Date de parution ou de première détection (UTC) |
| `l`, `la`, `lo` | Lieu et coordonnées |
| `p` | `titre` (lieu cité dans le titre), `article` (déduit de l'article par GDELT), `pays` (aucun lieu précis) |
| `y`, `v` | Type (clé de `EVT`) et ce qui est dit (clé de `DIT`), déduits de mots-clés |
| `n`, `a` | Nombre d'autres sites au titre identique, et leurs liens |

**Limites :** la traduction automatique se trompe parfois, surtout sur les noms de lieux et de personnes : le titre original reste sous chaque titre. lieu et type viennent de règles simples et se trompent parfois. Si un titre cite plusieurs villes, une seule est retenue. Les lieux sont dans `veille/lieux.txt`.
