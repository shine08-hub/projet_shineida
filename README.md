# projet_shineida
# Spread air — Application web de surveillance et d'analyse de la qualité de l'air

**Spread air** est une application web front-end développée en **HTML5, CSS3 et JavaScript natif (ES6+)** permettant d'interroger, de visualiser et de comparer en temps réel les données atmosphériques de n'importe quelle localisation dans le monde.

---

## Architecture technique et fonctionnement

L'application repose sur une architecture **100 % côté client** sans serveur intermédiaire, articulée autour de trois vues synchronisées via l'API Web Storage (`localStorage`) et de requêtes asynchrones (`fetch` / `async-await`) vers plusieurs services REST :

### 1. Intégration d'APIs externes
* **WAQI API (World Air Quality Index) :**
  * Recherche spatiale des capteurs officiels autour d'un point via l'endpoint `/map/bounds/` (rayon géographique paramétré).
  * Récupération détaillée par station (`/feed/@uid/` et `/feed/geo:lat;lon/`) incluant l'indice global **AQI**, les concentrations individuelles des polluants (`PM2.5`, `PM10`, `NO₂`, `SO₂`, `O₃`, `CO` dans l'objet `iaqi`) et les séries temporelles journalières (`forecast.daily`).
* **Nominatim API (OpenStreetMap) :**
  * **Géocodage direct** (`/search`) : conversion d'un nom de ville saisi par l'utilisateur en coordonnées géographiques (`latitude`, `longitude`).
  * **Géocodage inverse** (`/reverse`) : identification automatique de l'adresse ou de la commune à partir de coordonnées GPS saisies manuellement ou obtenues via l'API `navigator.geolocation`.

### 2. Traitement des données et fiabilité d'affichage
* **Gestion des stations incomplètes :** certaines stations urbaines ne publient que la mesure instantanée sans historique journalier. L'application détecte automatiquement l'absence de `forecast.daily` sur la station de référence et exploite les séries temporelles de la station voisine la plus proche afin de garantir l'affichage des courbes d'évolution et du comparateur de dates.
* **Contrôle de fraîcheur des relevés :** vérification de l'horodatage de chaque station et signalement automatique des capteurs dont la dernière mesure dépasse 48 heures.
* **Persistance locale (`localStorage`) :** conservation sans cookies de la localisation courante (`lieuChoisi`), de la liste des villes favorites (`favorisAir`) et du seuil d'alerte personnalisé (`seuilAlerteAQI`).

---

## Fonctionnalités de l'application

### Page d'accueil (`index.html` / `main.js`)
* **Recherche multi-modes :** recherche par nom de ville avec suggestions, saisie directe de coordonnées GPS (latitude/longitude) ou géolocalisation automatique en un clic.
* **Accès rapide aux favoris :** menu déroulant affichant le compteur et la liste des localisations sauvegardées.

### Tableau de bord d'analyse (`details.html` / `details.js`)
* **Synthèse atmosphérique :** calcul du niveau de qualité de l'air (code couleur normalisé), évolution sur les dernières 24 heures, recommandations sanitaires et alerte visuelle en cas de dépassement du seuil AQI défini par l'utilisateur.
* **Cartographie interactive (Leaflet.js) :** positionnement de la zone recherchée et affichage des stations de mesure colorées selon leur indice AQI.
* **Analyse des polluants et graphiques (Chart.js) :** tableau détaillé des concentrations (`µg/m³`, `mg/m³`), courbes d'évolution multi-jours (moyenne, minimum, maximum), filtrage par polluant et bascule entre la *station concernée* et *toutes les stations proches*.
* **Comparaison historique et export :** tableau comparatif des concentrations moyennes entre deux dates sélectionnées, suivi GPS continu (`watchPosition`) et export des données brutes aux formats **JSON** et **CSV**.

### Comparateur multi-villes (`comparaison.html` / `comparaison.js`)
* **Carrousel interactif :** comparaison côte à côte des localisations enregistrées en favoris selon l'indice AQI ou un polluant spécifique.
* **Tri dynamique et calcul d'écarts :** classement croissant ou décroissant et calcul automatique de l'écart maximal entre la ville la plus exposée et la moins exposée.

---
### Limites actuelles et perspectives d'amélioration

Bien que l'application soit pleinement fonctionnelle côté client, plusieurs évolutions techniques sont envisagées pour une future version :

* ---
* **Protection de la clé API :** Actuellement, la clé `TOKEN_WAQI` est écrite directement dans le code JavaScript visible par le navigateur. L'ajout d'un petit serveur intermédiaire permettrait de la garder secrète.
* **Mise en mémoire temporaire (cache) :** À chaque rechargement de page, l'application redemande les données à l'API, même si elles n'ont pas encore changé. Garder les résultats en mémoire pendant 15 minutes rendrait le site plus rapide et économiserait les appels à l'API.
* **Historique sur plusieurs mois :** L'API gratuite ne fournit que les relevés récents sur quelques jours. Enregistrer les mesures chaque jour dans une base de données permettrait d'observer l'évolution de la pollution sur toute une année.
* **Utilisation hors connexion :** Ajouter un mode hors ligne permettrait de consulter les dernières mesures enregistrées même sans connexion Internet, et d'installer le site comme une application sur mobile.
* **Ajouter des interactions pour rendre l'experience du navigateur sympathique.
* **Ajouter une option pour le pollen, c est aussi tres frequent comme allergie.
---

## Structure des fichiers

```text
spread-air/
├── index.html          # Interface d'accueil, recherche multi-critères et menu favoris
├── main.js             # Géocodage (Nominatim), géolocalisation et gestion du localStorage
├── details.html        # Page d'analyse détaillée, carte Leaflet et graphiques
├── details.js          # Appels API WAQI, génération des graphiques Chart.js et exports
├── comparaison.html    # Interface de comparaison des localisations favorites
├── comparaison.js      # Récupération multi-stations, tri et calcul des écarts
├── style.css           # Feuille de style unifiée et responsive
└── README.md           # Documentation technique du projet

