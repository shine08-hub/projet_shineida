# projet_shineida
# Spread air — Application web de suivi de la qualité de l'air

**Spread air** est une application web front-end permettant de consulter, analyser et comparer la qualité de l'air en temps réel à partir d'une recherche par ville, par coordonnées GPS ou par géolocalisation.

---

## Fonctionnalités principales

* **Recherche multi-critères (`index.html`) :**
  * Recherche par nom de ville avec autocomplétion géographique (API Nominatim / OpenStreetMap).
  * Recherche directe par saisie de coordonnées GPS (latitude et longitude) avec identification du lieu correspondant.
  * Géolocalisation automatique en un clic (« Ma position actuelle »).
  * Accès rapide aux localisations enregistrées via le menu déroulant des favoris.
* **Analyse détaillée d'une zone (`details.html`) :**
  * Synthèse atmosphérique avec indice global (AQI), tendance sur 24 heures et recommandations sanitaires adaptées.
  * Carte interactive affichant la position recherchée et les stations de mesure (Leaflet / OpenStreetMap).
  * Relevés détaillés des principaux polluants (`PM2.5`, `PM10`, `NO₂`, `SO₂`, `O₃`, `CO`) et graphiques d'évolution sur plusieurs jours (Chart.js).
  * Bascule entre la station concernée et l'ensemble des stations voisines, ainsi qu'un filtre par polluant.
  * Historique permettant de comparer les concentrations moyennes entre deux dates.
  * Paramétrage d'un seuil d'alerte personnalisé (AQI), suivi GPS continu et export des relevés aux formats **JSON** et **CSV**.
* **Comparaison des favoris (`comparaison.html`) :**
  * Carrousel interactif permettant de comparer plusieurs localisations favorites selon un polluant précis ou l'indice AQI global.
  * Tri croissant ou décroissant et calcul automatique de l'écart maximal entre les villes comparées.

---

## Architecture du projet

Le projet est développé en **HTML5, CSS3 et JavaScript natif (ES6+)** sans framework lourd ni serveur back-end :

```text
spread-air/
|-logo.png
├── index.html          # Page d'accueil, recherche (ville, GPS, position) et menu favoris
├── main.js             # Logique de recherche, géocodage et gestion du menu favoris
├── details.html        # Interface d'analyse détaillée, carte et graphiques
├── details.js          # Appels API WAQI, graphiques Chart.js et exports JSON/CSV
├── comparaison.html    # Interface de comparaison des villes favorites
├── comparaison.js    # Logique de tri, calcul d'écarts et navigation entre cartes
├── style.css         # Feuille de style unifiée (charte vert émeraude & blanc)
└── README.md           # Documentation du projet
