# carte-veille

Carte interactive de l'Arabie saoudite et du Yémen : fonds de carte (relief, satellite, températures au sol, lumières nocturnes), repérage d'anomalies, dessin et mesures.

Site : https://sol-67stras.github.io/carte-veille/

Les dessins restent dans le navigateur de chaque visiteur. Ils ne sont ni envoyés, ni publiés ici.

Les événements ajoutés à la main suivent la même règle et forment une base séparée, décrite dans `source/EVENEMENTS.md`. Ne déposez jamais un fichier de cette base ici : le dépôt est public.

La veille automatique relève chaque heure des titres de presse et les place sur la carte. Elle est décrite dans `source/VEILLE.md`.

« Voir une journée » limite la carte à un jour et compose un bulletin : événements validés, puis titres encore à trier. Le bulletin est fait dans le navigateur, il n'est pas publié.

## Contenu du dépôt

- `index.html` : la carte complète, en un seul fichier. C'est la page publiée par GitHub Pages.
- `source/` : le code qui sert à la construire.

## Mettre à jour la carte

Ne modifiez pas `index.html` à la main. Depuis `source/` :

```sh
for f in vendor/*.tgz; do mkdir -p "vendor/x_$(basename "$f")"; tar xzf "$f" -C "vendor/x_$(basename "$f")"; done
python3 build.py
cp dist/carte.html ../index.html
```

## Sources et licences

- Satellite sans nuages : EOxCloudless, EOX IT Services GmbH (données Copernicus Sentinel modifiées, 2025), CC BY-NC-SA 4.0, usage non commercial.
- Imagerie datée, températures, lumières nocturnes et points chauds : NASA GIBS / ESDIS.
- Sources de chaleur habituelles : calculées sur un an de détections VIIRS de la NASA (scripts dans `source/heat/`).
- Relief : Terrain Tiles (Mapzen, SRTM, GMTED2010, ETOPO1).
- Plan et routes : EOX::Maps, données © OpenStreetMap.
- Titres de presse : repérés par le projet GDELT. Chaque titre appartient à son éditeur et renvoie à son article.
- Événements vérifiés : UCDP Candidate Events Dataset (Hegre, Croicu, Eck et Högbladh, 2020), CC BY 4.0.
- Frontières et villes : Natural Earth.
- Bibliothèques : Leaflet, GeographicLib, mgrs et IBM Plex Sans. Leurs licences sont dans les archives de `source/vendor/`.
