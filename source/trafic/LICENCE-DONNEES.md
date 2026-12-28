# Trafic aérien capté autour de l'Arabie saoudite et du Yémen

Ces fichiers sont produits chaque jour par `source/trafic/collecte.py`, dans la branche `main`.

- **Source :** archives quotidiennes d'[adsb.lol](https://www.adsb.lol) et de [ses partenaires](https://www.adsb.lol/docs/acknowledgements/partners/).
- **Licence :** [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/), pour la source comme pour ces fichiers. Citez adsb.lol si vous les réutilisez.
- **Types et immatriculations :** base de [Mictronics](https://www.mictronics.de/aircraft-database/), reprise par [tar1090-db](https://github.com/wiedehopf/tar1090-db).

## Limite importante

Les avions sont captés par des récepteurs bénévoles au sol. Il n'y en a aucun autour de Djeddah, dans le sud de l'Arabie saoudite ni au Yémen : un zéro y signifie « non observé », pas « aucun avion ».

## `stats.json`

Pour chaque jour (UTC) : `w` avions vus dans le monde, `s` serveur d'origine, `g` cases de 1° où au moins 3 avions ont été vus, et `z` les zones :

| Champ | Contenu |
|---|---|
| `n` | Avions différents |
| `h` | Heures de vol captées |
| `m` | Avions militaires connus |
| `c` | Tranches de 10 minutes avec au moins un avion, sur 144 |
| `p` | Avions différents par heure UTC |

## `jours/AAAA-MM-JJ.json`

Trajectoires simplifiées des 30 derniers jours : `[code OACI, immatriculation, type, militaire, [[indicatif, points], …]]`. Les points se suivent par quatre (temps en pas de 10 s, latitude et longitude en millièmes de degré, altitude en centaines de pieds, -1 au sol). Chaque point est donné en écart par rapport au précédent.
