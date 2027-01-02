# carte-veille

Carte interactive de l'Arabie saoudite et du Yémen : fonds de carte (relief, satellite, températures au sol, lumières nocturnes), repérage d'anomalies, dessin et mesures.

Site : https://sol-67stras.github.io/carte-veille/

Les dessins restent dans le navigateur de chaque visiteur. Ils ne sont ni envoyés, ni publiés ici.

Les événements ajoutés à la main suivent la même règle et forment une base séparée, décrite dans `source/EVENEMENTS.md`. Ne déposez jamais un fichier de cette base ici : le dépôt est public.

La veille automatique relève chaque heure des titres de presse et les place sur la carte. Elle est décrite dans `source/VEILLE.md`.

« Voir une journée » limite la carte à un jour et compose un bulletin : événements validés, puis titres encore à trier. Le bulletin est fait dans le navigateur, il n'est pas publié.

« Film et frise » montre jour par jour les dessins datés et les événements validés, puis en fait une vidéo MP4 ou une image de la frise. Tout est fabriqué dans le navigateur, rien n'est envoyé. Une ligne de front qui bouge est une suite d'entités de même champ `serie`, chacune valable jusqu'au début de la suivante. Code : `source/src/film.js`. Tests : `cd source/test && node film.js` (demande `ffmpeg`).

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
- **Limite** : aucune source gratuite testée fin 2026 ne capte les avions autour de Djeddah, dans le sud de l'Arabie saoudite ni au Yémen. La carte hachure ces zones. Un trajet en pointillés est supposé, pas capté : il relie en ligne directe un avion perdu de vue puis retrouvé.

Tests : `cd source/test && node avions.js DOSSIER`, avec une copie de la branche `trafic-donnees`.

## Sources et licences

- Satellite sans nuages : EOxCloudless, EOX IT Services GmbH (données Copernicus Sentinel modifiées, 2025), CC BY-NC-SA 4.0, usage non commercial.
- Imagerie datée, températures, lumières nocturnes et points chauds : NASA GIBS / ESDIS.
- Sources de chaleur habituelles : calculées sur un an de détections VIIRS de la NASA (scripts dans `source/heat/`).
- Avions en direct : FlyItalyADSB, CC BY-SA 4.0. Historique : adsb.lol et ses contributeurs, ODbL 1.0.
- Relief : Terrain Tiles (Mapzen, SRTM, GMTED2010, ETOPO1).
- Plan et routes : EOX::Maps, données © OpenStreetMap.
- Titres de presse : repérés par le projet GDELT. Chaque titre appartient à son éditeur et renvoie à son article. Les titres arabes et anglais sont traduits par les modèles libres de Firefox (Mozilla, MPL 2.0).
- Événements vérifiés : UCDP Candidate Events Dataset (Hegre, Croicu, Eck et Högbladh, 2020), CC BY 4.0.
- Zones de contrôle : carte « Yemen Conflict » de l'INSS (Stéphane Cohen), affichée avec son accord, en direct ou en images datées sous les calques. Ses données ne sont pas partagées et ne doivent pas être extraites. Voir `inss/LISEZMOI.md`.
- Frontières et villes : Natural Earth.
- Films : les sources du fond sont inscrites dans l'image. Avec le fond satellite, le film garde la licence CC BY-NC-SA 4.0.
- Bibliothèques : Leaflet, GeographicLib, mgrs, mp4-muxer et IBM Plex Sans. Leurs licences sont dans les archives de `source/vendor/`.
