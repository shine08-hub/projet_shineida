const TOKEN_WAQI = "ton_token_waqi";


const donneesSauvegardees = localStorage.getItem("lieuChoisi");
if (!donneesSauvegardees) {
    window.location.href = "index.html";
}

let lieu = JSON.parse(donneesSauvegardees);
document.getElementById("titre-lieu").textContent = lieu.nom.split(",")[0];
document.getElementById("coords-lieu").textContent = `${lieu.nom} — Coordonnées : ${lieu.lat}, ${lieu.lon}`;

const INFOS_POLLUANTS = {
    pm25: { nom: "Particules fines PM2.5", unite: "µg/m³" },
    pm10: { nom: "Particules PM10", unite: "µg/m³" },
    no2:  { nom: "Dioxyde d’azote (NO₂)", unite: "µg/m³" },
    so2:  { nom: "Dioxyde de soufre (SO₂)", unite: "µg/m³" },
    o3:   { nom: "Ozone (O₃)", unite: "µg/m³" },
    co:   { nom: "Monoxyde de carbone (CO)", unite: "mg/m³" }
};

let stationsCompletes = [];
let graphiquesActifs = [];
let carteLeaflet = null;
let groupeMarqueurs = null;
let idSuiviGps = null;

const selectStation = document.getElementById("filtre-station");
const selectPolluant = document.getElementById("filtre-polluant");

// --- 1. SEUIL D'ALERTE PERSONNALISABLE ---
const inputSeuil = document.getElementById("input-seuil-aqi");
let seuilAlerte = Number(localStorage.getItem("seuilAlerteAQI")) || 100;
inputSeuil.value = seuilAlerte;

document.getElementById("btn-sauver-seuil").addEventListener("click", () => {
    const val = Number(inputSeuil.value);
    if (!isNaN(val) && val > 0) {
        seuilAlerte = val;
        localStorage.setItem("seuilAlerteAQI", String(seuilAlerte));
        verifierSeuilEtGenererResume();
    }
});

// --- 2. GESTION DES FAVORIS ---
function obtenirFavoris() {
    return JSON.parse(localStorage.getItem("favorisAir")) || [];
}

const btnFavori = document.getElementById("btn-favori");
function mettreAJourBoutonFavori() {
    const existe = obtenirFavoris().some(f => f.nom === lieu.nom);
    btnFavori.textContent = existe ? "Retirer des favoris" : "Ajouter aux favoris";
}

btnFavori.addEventListener("click", () => {
    let favoris = obtenirFavoris();
    const index = favoris.findIndex(f => f.nom === lieu.nom);
    if (index === -1) {
        favoris.push({ nom: lieu.nom, lat: lieu.lat, lon: lieu.lon });
    } else {
        favoris.splice(index, 1);
    }
    localStorage.setItem("favorisAir", JSON.stringify(favoris));
    mettreAJourBoutonFavori();
});
mettreAJourBoutonFavori();

// --- 3. SUIVI GPS AUTOMATIQUE ---
const btnSuiviGps = document.getElementById("btn-suivi-gps");
btnSuiviGps.addEventListener("click", () => {
    if (!("geolocation" in navigator)) {
        alert("La géolocalisation n'est pas supportée par votre navigateur.");
        return;
    }
    if (idSuiviGps !== null) {
        navigator.geolocation.clearWatch(idSuiviGps);
        idSuiviGps = null;
        btnSuiviGps.textContent = "Activer le suivi GPS";
        return;
    }
    btnSuiviGps.textContent = "Suivi GPS actif (Arrêter)";
    idSuiviGps = navigator.geolocation.watchPosition(
        (pos) => {
            const nLat = pos.coords.latitude.toFixed(4);
            const nLon = pos.coords.longitude.toFixed(4);
            if (Math.abs(nLat - lieu.lat) > 0.005 || Math.abs(nLon - lieu.lon) > 0.005) {
                lieu = { nom: `Position actuelle (${nLat}, ${nLon})`, lat: nLat, lon: nLon };
                localStorage.setItem("lieuChoisi", JSON.stringify(lieu));
                document.getElementById("titre-lieu").textContent = "Position actuelle";
                document.getElementById("coords-lieu").textContent = `Coordonnées : ${lieu.lat}, ${lieu.lon}`;
                if (carteLeaflet) carteLeaflet.setView([nLat, nLon], 12);
                chargerStationsProches();
            }
        },
        (err) => {
            alert("Position GPS indisponible : " + err.message);
            btnSuiviGps.textContent = "Activer le suivi GPS";
            idSuiviGps = null;
        },
        { enableHighAccuracy: true }
    );
});

// --- 4. EXPORT JSON & CSV ---
function telechargerFichier(contenu, nomFichier, typeMime) {
    const blob = new Blob([contenu], { type: typeMime });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = nomFichier;
    lien.click();
    URL.revokeObjectURL(url);
}

document.getElementById("btn-export-json").addEventListener("click", () => {
    if (stationsCompletes.length === 0) return;
    const data = {
        lieu: lieu,
        dateExport: new Date().toISOString(),
        stations: stationsCompletes.map(d => ({
            station: d.city?.name,
            coordonnees: d.city?.geo,
            aqi: d.aqi,
            dateReleve: d.time?.s,
            mesures: d.iaqi
        }))
    };
    telechargerFichier(JSON.stringify(data, null, 2), "mesures-qualite-air.json", "application/json");
});

document.getElementById("btn-export-csv").addEventListener("click", () => {
    if (stationsCompletes.length === 0) return;
    const lignes = ["Station;Latitude;Longitude;AQI;Polluant;Valeur;Unite;DateReleve"];
    stationsCompletes.forEach(d => {
        const nom = (d.city?.name || "").replace(/;/g, ",");
        const lat = d.city?.geo?.[0] ?? "";
        const lon = d.city?.geo?.[1] ?? "";
        const aqi = d.aqi ?? "";
        const date = d.time?.s ?? "";
        Object.keys(INFOS_POLLUANTS).forEach(cle => {
            const val = d.iaqi?.[cle]?.v;
            if (val !== undefined) {
                lignes.push(`${nom};${lat};${lon};${aqi};${INFOS_POLLUANTS[cle].nom};${val};${INFOS_POLLUANTS[cle].unite};${date}`);
            }
        });
    });
    telechargerFichier("\uFEFF" + lignes.join("\n"), "mesures-qualite-air.csv", "text/csv;charset=utf-8");
});

// --- 5. INTERPRÉTATION ET CODE VISUEL ---
function interpreterQualiteAir(aqiValeur) {
    const aqi = Number(aqiValeur);
    if (isNaN(aqi) || aqiValeur === "-" || aqiValeur === undefined) {
        return { libelle: "Donnée indisponible", classe: "niveau-inconnu", couleurHex: "#6b7280", conseil: "Aucune mesure récente exploitable.", recommandation: "Consultez une station voisine." };
    }
    if (aqi <= 50) {
        return { libelle: `Bonne (AQI ${aqi})`, classe: "niveau-bon", couleurHex: "#10b981", conseil: "Air sain.", recommandation: "Conditions favorables pour toutes les activités en extérieur." };
    }
    if (aqi <= 100) {
        return { libelle: `Moyenne (AQI ${aqi})`, classe: "niveau-moyen", couleurHex: "#eab308", conseil: "Qualité acceptable.", recommandation: "Activités extérieures possibles ; personnes sensibles vigilantes." };
    }
    if (aqi <= 150) {
        return { libelle: `Dégradée (AQI ${aqi})`, classe: "niveau-degrade", couleurHex: "#f97316", conseil: "Qualité dégradée.", recommandation: "Limitez les efforts physiques prolongés en plein air." };
    }
    return { libelle: `Mauvaise (AQI ${aqi})`, classe: "niveau-mauvais", couleurHex: "#ef4444", conseil: "Pollution élevée.", recommandation: "Évitez les activités sportives intenses en extérieur." };
}

function verifierSeuilEtGenererResume() {
    const blocAlerte = document.getElementById("alerte-seuil");
    const blocResume = document.getElementById("resume-automatique");
    const blocReco = document.getElementById("recommandations-sante");
    const badgePrincipal = document.getElementById("badge-aqi-principal");

    if (stationsCompletes.length === 0) return;

    const depassements = stationsCompletes.filter(d => !isNaN(Number(d.aqi)) && Number(d.aqi) > seuilAlerte);
    if (depassements.length > 0) {
        const noms = depassements.map(s => `${s.city?.name} (AQI ${s.aqi})`).join(", ");
        blocAlerte.style.display = "block";
        blocAlerte.innerHTML = `<strong>Alerte dépassement de seuil (${seuilAlerte} AQI) :</strong> ${noms}.`;
    } else {
        blocAlerte.style.display = "none";
    }

    const stationRef = stationsCompletes[0];
    const interp = interpreterQualiteAir(stationRef.aqi);
    badgePrincipal.textContent = interp.libelle;
    badgePrincipal.className = `badge-qualite ${interp.classe}`;

    const stationAvecHistorique = stationsCompletes.find(s => s.forecast?.daily?.pm25 || s.forecast?.daily?.pm10) || stationRef;
    const serie = stationAvecHistorique.forecast?.daily?.pm25 || stationAvecHistorique.forecast?.daily?.pm10 || [];

    let phrase24h = "La qualité de l’air est restée stable au cours des dernières 24 heures.";
    if (serie.length >= 2) {
        const av = serie[serie.length - 2].avg;
        const der = serie[serie.length - 1].avg;
        if (der > av) phrase24h = "La qualité de l’air s’est dégradée au cours des dernières 24 heures.";
        else if (der < av) phrase24h = "La qualité de l’air s’est améliorée au cours des dernières 24 heures.";
    }

    blocResume.innerHTML = `<p><strong>Synthèse :</strong> ${phrase24h}</p>`;
    blocReco.innerHTML = `<p><strong>Recommandation :</strong> ${interp.recommandation}</p>`;
}

// --- 6. COMPARAISON ENTRE DEUX DATES ---
function initialiserComparaisonDates() {
    const selectDate1 = document.getElementById("date-1");
    const selectDate2 = document.getElementById("date-2");
    const zoneResultat = document.getElementById("resultat-comparaison-dates");

    const stationHistorique = stationsCompletes.find(d => d.forecast?.daily && Object.keys(d.forecast.daily).length > 0);
    const ensembleDates = new Set();

    if (stationHistorique) {
        Object.values(stationHistorique.forecast.daily).forEach(serie => {
            if (Array.isArray(serie)) serie.forEach(j => ensembleDates.add(j.day));
        });
    }

    const datesDisponibles = Array.from(ensembleDates).sort();
    if (datesDisponibles.length < 2) {
        zoneResultat.innerHTML = "<p class='texte-secondaire'>Historique insuffisant pour comparer deux dates sur cette zone.</p>";
        return;
    }

    selectDate1.innerHTML = "";
    selectDate2.innerHTML = "";
    datesDisponibles.forEach(date => {
        selectDate1.innerHTML += `<option value="${date}">${date}</option>`;
        selectDate2.innerHTML += `<option value="${date}">${date}</option>`;
    });

    selectDate1.value = datesDisponibles[0];
    selectDate2.value = datesDisponibles[datesDisponibles.length - 1];

    function comparerDates() {
        const d1 = selectDate1.value;
        const d2 = selectDate2.value;
        const daily = stationHistorique.forecast.daily;

        let lignes = "";
        Object.keys(INFOS_POLLUANTS).forEach(cle => {
            const serie = daily[cle];
            if (!serie) return;
            const m1 = serie.find(j => j.day === d1);
            const m2 = serie.find(j => j.day === d2);
            if (m1 && m2) {
                const info = INFOS_POLLUANTS[cle];
                const diff = (m2.avg - m1.avg).toFixed(1);
                const signe = Number(diff) > 0 ? `+${diff}` : diff;
                const tendance = Number(diff) > 0 ? "Dégradation" : (Number(diff) < 0 ? "Amélioration" : "Stable");
                lignes += `
                    <tr>
                        <td><strong>${info.nom}</strong></td>
                        <td>${m1.avg} ${info.unite}</td>
                        <td>${m2.avg} ${info.unite}</td>
                        <td>${signe} ${info.unite} (${tendance})</td>
                    </tr>
                `;
            }
        });

        zoneResultat.innerHTML = lignes ? `
            <table>
                <thead>
                    <tr>
                        <th>Polluant</th>
                        <th>Moyenne le ${d1}</th>
                        <th>Moyenne le ${d2}</th>
                        <th>Évolution</th>
                    </tr>
                </thead>
                <tbody>${lignes}</tbody>
            </table>
        ` : "<p class='texte-secondaire'>Aucune donnée commune entre ces deux dates.</p>";
    }

    selectDate1.addEventListener("change", comparerDates);
    selectDate2.addEventListener("change", comparerDates);
    comparerDates();
}

// --- 7. CARTE INTERACTIVE LEAFLET ---
function initialiserCarte() {
    if (carteLeaflet) return;
    const lat = parseFloat(lieu.lat);
    const lon = parseFloat(lieu.lon);
    carteLeaflet = L.map("carte-stations").setView([lat, lon], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap"
    }).addTo(carteLeaflet);
    groupeMarqueurs = L.layerGroup().addTo(carteLeaflet);
}

function mettreAJourMarqueursCarte(stations) {
    initialiserCarte();
    groupeMarqueurs.clearLayers();

    const lat = parseFloat(lieu.lat);
    const lon = parseFloat(lieu.lon);
    L.marker([lat, lon]).addTo(groupeMarqueurs)
        .bindPopup(`<strong>Zone recherchée :</strong><br>${lieu.nom}`);

    stations.forEach((d) => {
        const sLat = d.city?.geo?.[0];
        const sLon = d.city?.geo?.[1];
        if (sLat === undefined || sLon === undefined) return;
        const interp = interpreterQualiteAir(d.aqi);
        L.circleMarker([sLat, sLon], {
            radius: 11,
            fillColor: interp.couleurHex,
            color: "#ffffff",
            weight: 2,
            fillOpacity: 0.9
        })
        .addTo(groupeMarqueurs)
        .bindPopup(`<strong>${d.city?.name || "Station"}</strong><br>Niveau : ${interp.libelle}<br>Relevé : ${d.time?.s || "Indisponible"}`);
    });
}

function verifierMesureRecente(dateStr) {
    if (!dateStr) return false;
    const dateReleve = new Date(dateStr.replace(" ", "T"));
    if (isNaN(dateReleve.getTime())) return true;
    return (Date.now() - dateReleve.getTime()) / (1000 * 60 * 60) <= 48;
}

// --- 8. GÉNÉRATION DES FICHES STATIONS & GRAPHIQUES ---
function creerCarteStationHTML(d, indexStation, polluantChoisi, graphiquesAPreparer, stationSourceHistorique) {
    const nomStation = d.city?.name || "Station sans nom";
    const latStation = d.city?.geo?.[0] ?? "Donnée manquante";
    const lonStation = d.city?.geo?.[1] ?? "Donnée manquante";
    const dateMesure = d.time?.s || null;
    const estRecente = verifierMesureRecente(dateMesure);

    const interp = interpreterQualiteAir(d.aqi);
    const mesures = d.iaqi || {};

    const aSonPropreHistorique = d.forecast?.daily && Object.keys(d.forecast.daily).length > 0;
    const evolutionJours = aSonPropreHistorique
        ? d.forecast.daily
        : (stationSourceHistorique?.forecast?.daily || {});
    const noteSource = !aSonPropreHistorique && stationSourceHistorique
        ? ` (données d'évolution issues de la station voisine : ${stationSourceHistorique.city?.name})`
        : "";

    const clesPolluants = polluantChoisi === "tous"
        ? Object.keys(INFOS_POLLUANTS)
        : [polluantChoisi];

    let lignesTableau = "";
    clesPolluants.forEach((cle) => {
        const info = INFOS_POLLUANTS[cle];
        const valeurBrute = mesures[cle]?.v;
        const aUneDonnee = valeurBrute !== undefined && valeurBrute !== null;

        lignesTableau += `
            <tr>
                <td><strong>${info.nom}</strong></td>
                <td>${aUneDonnee ? valeurBrute : "<em>Donnée manquante</em>"}</td>
                <td>${aUneDonnee ? info.unite : "—"}</td>
                <td>${dateMesure || "<em>Date manquante</em>"}</td>
            </tr>
        `;
    });

    let htmlGraphiques = "";
    clesPolluants.forEach((cle) => {
        const serie = evolutionJours[cle];
        if (serie && serie.length > 0) {
            const info = INFOS_POLLUANTS[cle];
            const canvasId = `graph-${indexStation}-${cle}`;
            htmlGraphiques += `
                <div class="bloc-graphique">
                    <h4>Évolution sur plusieurs jours — ${info.nom}${noteSource}</h4>
                    <canvas id="${canvasId}" height="110"></canvas>
                </div>
            `;
            graphiquesAPreparer.push({ canvasId, serie, info });
        }
    });

    const carte = document.createElement("article");
    carte.className = "carte-station-bloc";
    carte.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
            <h3>${nomStation}</h3>
            <span class="badge-qualite ${interp.classe}">${interp.libelle}</span>
        </div>
        <p class="texte-secondaire" style="margin:0.4rem 0 0.8rem;">
            Coordonnées : ${latStation}, ${lonStation} — Dernier relevé : ${dateMesure || "Donnée manquante"}
        </p>
        ${!dateMesure || !estRecente
            ? `<p class="alerte-erreur">Station sans mesure récente (dernier relevé : ${dateMesure || "inconnu"}).</p>`
            : ""}

        <table>
            <thead>
                <tr>
                    <th>Polluant</th>
                    <th>Valeur mesurée</th>
                    <th>Unité</th>
                    <th>Date et heure</th>
                </tr>
            </thead>
            <tbody>${lignesTableau}</tbody>
        </table>

        ${htmlGraphiques || "<p class='texte-secondaire' style='margin-top:0.8rem;'><em>Aucune donnée d'évolution disponible pour ce polluant.</em></p>"}
    `;
    return carte;
}

function afficherStationsFiltrees() {
    const conteneur = document.getElementById("liste-stations");
    const statut = document.getElementById("statut-api");
    const modeStation = selectStation.value; // "reference" ou "toutes"
    const polluantChoisi = selectPolluant.value;

    graphiquesActifs.forEach(g => g.destroy());
    graphiquesActifs = [];
    conteneur.innerHTML = "";

    if (stationsCompletes.length === 0) {
        conteneur.innerHTML = "<p>Aucune donnée disponible pour cette zone.</p>";
        return;
    }

    const stationsAAfficher = modeStation === "reference"
        ? [stationsCompletes[0]]
        : stationsCompletes;

    statut.textContent = modeStation === "reference"
        ? "Station de référence :"
        : `${stationsCompletes.length} station(s) de mesure dans la zone :`;

    mettreAJourMarqueursCarte(stationsAAfficher);

    const stationAvecHistorique = stationsCompletes.find(
        s => s.forecast?.daily && Object.keys(s.forecast.daily).length > 0
    );

    const graphiquesAPreparer = [];

    stationsAAfficher.forEach((station, index) => {
        const carte = creerCarteStationHTML(
            station,
            index,
            polluantChoisi,
            graphiquesAPreparer,
            index === 0 ? stationAvecHistorique : null
        );
        conteneur.appendChild(carte);
    });

    graphiquesAPreparer.forEach(({ canvasId, serie, info }) => {
        const ctx = document.getElementById(canvasId);
        if (!ctx) return;

        const chart = new Chart(ctx, {
            type: "line",
            data: {
                labels: serie.map(j => j.day),
                datasets: [
                    {
                        label: `Moyenne (${info.unite})`,
                        data: serie.map(j => j.avg),
                        borderColor: "#064e3b",
                        backgroundColor: "rgba(16, 185, 129, 0.14)",
                        borderWidth: 2.5,
                        fill: true,
                        tension: 0.35
                    },
                    {
                        label: `Maximum (${info.unite})`,
                        data: serie.map(j => j.max),
                        borderColor: "#dc2626",
                        borderDash: [5, 5],
                        fill: false,
                        tension: 0.35
                    },
                    {
                        label: `Minimum (${info.unite})`,
                        data: serie.map(j => j.min),
                        borderColor: "#10b981",
                        borderDash: [5, 5],
                        fill: false,
                        tension: 0.35
                    }
                ]
            },
            options: {
                responsive: true,
                scales: {
                    y: { title: { display: true, text: info.unite } }
                }
            }
        });
        graphiquesActifs.push(chart);
    });
}

selectStation.addEventListener("change", afficherStationsFiltrees);
selectPolluant.addEventListener("change", afficherStationsFiltrees);

// --- 9. CHARGEMENT INITIAL ---
async function recupererDetailsStation(uidStation) {
    const url = `https://api.waqi.info/feed/@${uidStation}/?token=${TOKEN_WAQI}`;
    const reponse = await fetch(url);
    if (!reponse.ok) throw new Error("Erreur HTTP " + reponse.status);
    const json = await reponse.json();
    if (json.status !== "ok" || !json.data) return null;
    return json.data;
}

async function chargerStationsProches() {
    const statut = document.getElementById("statut-api");
    const lat = parseFloat(lieu.lat);
    const lon = parseFloat(lieu.lon);
    const marge = 0.15;

    stationsCompletes = [];
    initialiserCarte();

    try {
        const url = `https://api.waqi.info/map/bounds/?latlng=${lat - marge},${lon - marge},${lat + marge},${lon + marge}&token=${TOKEN_WAQI}`;
        const reponse = await fetch(url);
        if (!reponse.ok) throw new Error("Serveur WAQI inaccessible.");

        const json = await reponse.json();
        if (json.status !== "ok" || !Array.isArray(json.data)) {
            statut.innerHTML = `<div class="alerte-erreur">Erreur renvoyée par l'API WAQI (vérifiez votre token).</div>`;
            return;
        }

        if (json.data.length === 0) {
            statut.innerHTML = `<div class="alerte-erreur">Aucune station de mesure trouvée à proximité de « ${lieu.nom} ».</div>`;
            return;
        }

        const stationsListe = json.data.slice(0, 5);
        for (const st of stationsListe) {
            try {
                const details = await recupererDetailsStation(st.uid);
                if (details) {
                    stationsCompletes.push(details);
                }
            } catch (e) {
                console.warn("Station ignorée :", st.uid);
            }
        }

        if (stationsCompletes.length === 0) {
            statut.innerHTML = `<div class="alerte-erreur">Aucune donnée exploitable pour les stations proches.</div>`;
            return;
        }

        verifierSeuilEtGenererResume();
        initialiserComparaisonDates();
        afficherStationsFiltrees();

    } catch (erreur) {
        statut.innerHTML = `<div class="alerte-erreur">Erreur de connexion à l'API : vérifiez votre connexion Internet.</div>`;
        console.error(erreur);
    }
}

chargerStationsProches();