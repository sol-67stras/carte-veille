# Base d'événements

Code : `src/evenements.js` et `src/evenements.css`. Tests : `cd test && node ev.js`.

La base est privée. Elle est gardée dans le navigateur (`localStorage`, clé `carte-ksa-yemen-v1-evenements`), séparée des dessins. Elle n'est ni envoyée, ni publiée, ni incluse dans le fichier « Enregistrer » de la carte. **Ne jamais déposer un fichier de base dans ce dépôt : il est public et peut contenir des témoignages.**

Fichier de sauvegarde : `{"format":"carte-veille-evenements","version":1,"evenements":[…]}`. Au chargement, les bases sont fusionnées par `id`, et la version au `modifie` le plus récent est gardée.

| Champ | Contenu |
|---|---|
| `id` | Identifiant stable |
| `origine` | `manuel`, ou `veille` (réservé à la future collecte automatique) |
| `type` | Clé de `EVT` (missile, drone, combat, manif…). La famille s'en déduit |
| `titre`, `note` | Texte libre |
| `date`, `heure`, `fuseau` | AAAA-MM-JJ, HH:MM ou vide, toujours `+03:00` (Yémen et Arabie saoudite) |
| `lieux[]` | `nom`, `lat`, `lon`, `position` (`point` ou `ville` pour le centre de la localité), `attaques`, `min`, `max` |
| `dit`, `auteur` | Ce qui est dit : `revendiquee`, `interceptee`, `rapportee` ou vide, et par qui |
| `etabli` | `non`, `probable` ou `confirme` |
| `materiels`, `materiel` | Nombre et nature du matériel, comptés à part des attaques |
| `sources[]` | `genre` (`temoin`, `tiers`, `article`, `reseau`, `officiel`), `titre`, `lien` |
| `cree`, `modifie` | Dates ISO |

Règles de comptage : le total est la somme de `lieux[].attaques`, jamais le nombre de sources. `min` et `max` donnent la fourchette si les sources divergent. La base ne contient que des événements validés : les informations en attente de la future veille devront être rangées à part.
