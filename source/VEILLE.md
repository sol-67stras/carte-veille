# Veille automatique

`veille/collecte.py` relève les titres de presse, `src/veille.js` les affiche. Tests : `python3 build.py DOSSIER && cd test && node ve.js`.

**Principe :** un titre n'est pas un événement. Les pastilles comptent des titres à trier. Seuls les événements validés dans le formulaire entrent dans la base et dans les statistiques. Un titre est « trié » quand son lien figure dans les sources d'un événement, ou quand il a été écarté. Les titres non triés des 31 derniers jours restent comptés dans le panneau, même hors de la période affichée.

**Fonctionnement :** `.github/workflows/veille.yml` lance la collecte toutes les heures. Les fichiers vont dans la branche `veille-donnees` : `index.json` (dernier relevé, nombre de titres par jour) et un fichier `AAAA-MM-JJ.json` par jour (heure du Yémen). La collecte ajoute des titres et n'efface aucun jour : il n'y a pas de durée de conservation. GitHub peut retarder un relevé, et suspend les tâches planifiées d'un dépôt resté 60 jours sans activité.

**Source :** [GDELT](https://www.gdeltproject.org/), fichiers GKG 2.1 publiés tous les quarts d'heure, titres en arabe, anglais et français. `veille/flux.json` accepte aussi des flux RSS (`nom`, `url`, `langue`, `pays`).

**UCDP :** `ucdp.json` reprend les événements candidats de l'année pour le Yémen et l'Arabie saoudite ([CC BY 4.0](https://ucdp.uu.se/downloads/), Hegre, Croicu, Eck et Högbladh, 2020), affichés par `src/ucdp.js`. Une nouvelle version paraît chaque mois.

**Non branchés :** UKMTO refuse la lecture automatique. Le `robots.txt` de ReliefWeb exclut ses flux RSS des robots : passer par son API, qui demande un nom d'application approuvé.

**Ce qui est gardé :** titre, lien, site et date. Jamais le texte des articles. Ne pas ajouter de données d'ACLED ou de l'INSS sans leur accord. L'INSS autorise l'affichage de sa carte avec mention (accord écrit du 31/12/2026), mais ne partage pas ses données : montrer sa carte ou ses images, sans en extraire les tracés (voir `inss/LISEZMOI.md`).

| Champ | Contenu |
|---|---|
| `id`, `t`, `u`, `s`, `g` | Identifiant, titre, lien, site, langue |
| `q` | Date de parution ou de première détection (UTC) |
| `l`, `la`, `lo` | Lieu et coordonnées |
| `p` | `titre` (lieu cité dans le titre), `article` (déduit de l'article par GDELT), `pays` (aucun lieu précis) |
| `y`, `v` | Type (clé de `EVT`) et ce qui est dit (clé de `DIT`), déduits de mots-clés |
| `n`, `a` | Nombre d'autres sites au titre identique, et leurs liens |

**Limites :** lieu et type viennent de règles simples et se trompent parfois. Si un titre cite plusieurs villes, une seule est retenue. Les lieux sont dans `veille/lieux.txt`.
