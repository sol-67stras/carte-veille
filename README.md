# carte-veille

Carte interactive de l'Arabie saoudite et du Yémen : fonds de carte (relief, satellite, températures au sol, lumières nocturnes), repérage d'anomalies, dessin et mesures.

Site : https://sol-67stras.github.io/carte-veille/

Les dessins restent dans le navigateur de chaque visiteur. Ils ne sont ni envoyés, ni publiés ici.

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

## Trafic aérien

- **En direct** : la carte interroge FlyItalyADSB avec la clé gratuite de chaque visiteur, gardée dans son navigateur. Ne déposez jamais de clé ici.
- **Jours passés et statistiques** : l'action « Trafic aérien » range chaque jour un résumé dans la branche `trafic-donnees` (format et limites dans `source/trafic/LICENCE-DONNEES.md`).
- **Limite** : aucune source gratuite testée fin 2026 ne capte les avions autour de Djeddah, dans le sud de l'Arabie saoudite ni au Yémen. La carte hachure ces zones.

Tests : `cd source/test && node avions.js DOSSIER`, avec une copie de la branche `trafic-donnees`.

## Sources et licences

- Satellite sans nuages : EOxCloudless, EOX IT Services GmbH (données Copernicus Sentinel modifiées, 2025), CC BY-NC-SA 4.0, usage non commercial.
- Imagerie datée, températures, lumières nocturnes et points chauds : NASA GIBS / ESDIS.
- Sources de chaleur habituelles : calculées sur un an de détections VIIRS de la NASA (scripts dans `source/heat/`).
- Avions en direct : FlyItalyADSB, CC BY-SA 4.0. Historique : adsb.lol et ses contributeurs, ODbL 1.0.
- Relief : Terrain Tiles (Mapzen, SRTM, GMTED2010, ETOPO1).
- Plan et routes : EOX::Maps, données © OpenStreetMap.
- Frontières et villes : Natural Earth.
- Bibliothèques : Leaflet, GeographicLib, mgrs et IBM Plex Sans. Leurs licences sont dans les archives de `source/vendor/`.
