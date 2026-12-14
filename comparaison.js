
const TOKEN_WAQI = "352da43b15a11c432b34b9b0d65ae399c2beed5a";

const INFOS_POLLUANTS = {
    aqi:  { nom: "Indice global (AQI)", unite: "AQI" },
    pm25: { nom: "Particules fines PM2.5", unite: "µg/m³" },
    pm10: { nom: "Particules PM10", unite: "µg/m³" },
    no2:  { nom: "Dioxyde d’azote (NO₂)", unite: "µg/m³" },
    so2:  { nom: "Dioxyde de soufre (SO₂)", unite: "µg/m³" },
    o3:   { nom: "Ozone (O₃)", unite: "µg/m³" },
    co:   { nom: "Monoxyde de carbone (CO)", unite: "mg/m³" }
};

let donneesFavoris = [];
let indexActif = 0;

const selectPolluant = document.getElementById("polluant-compare");
const selectOrdre = document.getElementById("ordre-tri");
const statut = document.getElementById("statut-compare");
const resumeEcarts = document.getElementById("resume-ecarts");
const piste = document.getElementById("coverflow-piste");
const pointsPagination = document.getElementById("points-pagination");
const btnPrev = document.getElementById("btn-prev");
const btnNext = document.getElementById("btn-next");

function obtenirFavoris() {
    return JSON.parse(localStorage.getItem("favorisAir")) || [];
}

function interpreterQualiteAir(aqiValeur) {
    const aqi = Number(aqiValeur);
    if (isNaN(aqi) || aqiValeur === "-" || aqiValeur === undefined) {
        return { libelle: "Indisponible", classe: "niveau-inconnu" };
    }
    if (aqi <= 50) return { libelle: "Bonne", classe: "niveau-bon" };
    if (aqi <= 100) return { libelle: "Moyenne", classe: "niveau-moyen" };
    if (aqi <= 150) return { libelle: "Dégradée", classe: "niveau-degrade" };
    return { libelle: "Mauvaise", classe: "niveau-mauvais" };
}

function extraireValeur(item, cle) {
    if (!item || !item.station) return null;
    if (cle === "aqi") {
        const val = Number(item.station.aqi);
        return isNaN(val) ? null : val;
    }
    const val = item.station.iaqi?.[cle]?.v;
    return val !== undefined && val !== null ? Number(val) : null;
}

function positionnerCartesSwipe() {
    const cartes = document.querySelectorAll(".carte-swipe");
    const points = document.querySelectorAll(".point-page");

    cartes.forEach((carte, i) => {
        const decalage = i - indexActif;
        carte.classList.toggle("active", decalage === 0);

        if (decalage === 0) {
            carte.style.transform = "translateX(0) scale(1)";
            carte.style.zIndex = 10;
            carte.style.opacity = "1";
            carte.style.pointerEvents = "auto";
        } else if (Math.abs(decalage) === 1) {
            const translate = decalage * 340;
            carte.style.transform = `translateX(${translate}px) scale(0.88)`;
            carte.style.zIndex = 5;
            carte.style.opacity = "0.55";
            carte.style.pointerEvents = "auto";
        } else {
            carte.style.transform = "translateX(0) scale(0.75)";
            carte.style.zIndex = 1;
            carte.style.opacity = "0";
            carte.style.pointerEvents = "none";
        }
    });

    points.forEach((pt, i) => pt.classList.toggle("actif", i === indexActif));
}

function allerACarte(nouvelIndex) {
    const total = document.querySelectorAll(".carte-swipe").length;
    if (total === 0) return;
    indexActif = Math.max(0, Math.min(total - 1, nouvelIndex));
    positionnerCartesSwipe();
}

function afficherComparaison() {
    if (!piste || !pointsPagination) return;

    const cle = selectPolluant.value;
    const ordre = selectOrdre.value;
    const info = INFOS_POLLUANTS[cle];

    piste.innerHTML = "";
    pointsPagination.innerHTML = "";
    resumeEcarts.innerHTML = "";

    if (donneesFavoris.length === 0) {
        statut.textContent = "Aucune localisation favorite enregistrée. Ajoutez des villes depuis la page d'analyse.";
        return;
    }

    const listeTriee = [...donneesFavoris].sort((a, b) => {
        const va = extraireValeur(a, cle);
        const vb = extraireValeur(b, cle);
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        return ordre === "desc" ? vb - va : va - vb;
    });

    const valeursValides = listeTriee.map(x => extraireValeur(x, cle)).filter(v => v !== null);
    const minVal = valeursValides.length > 0 ? Math.min(...valeursValides) : null;
    const maxVal = valeursValides.length > 0 ? Math.max(...valeursValides) : null;

    if (valeursValides.length >= 2) {
        const ecartMax = (maxVal - minVal).toFixed(1);
        resumeEcarts.innerHTML = `<p style="margin:0.6rem 0; font-size:0.9rem; color:#064e3b;"><strong>Écart maximal (${info.nom}) :</strong> ${ecartMax} ${info.unite} entre la ville la plus exposée et la moins exposée.</p>`;
    }

    statut.textContent = `${listeTriee.length} localisation(s) comparée(s) :`;
    indexActif = 0;

    listeTriee.forEach((item, index) => {
        const val = extraireValeur(item, cle);
        const interp = interpreterQualiteAir(item.station?.aqi);
        const nomCourt = item.favori.nom.split(",")[0];
        const diffMin = (val !== null && minVal !== null) ? `+${(val - minVal).toFixed(1)} ${info.unite} vs la moins polluée` : "Donnée indisponible";

        const carte = document.createElement("article");
        carte.className = "carte-swipe";
        carte.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.78rem; font-weight:700; color:#6b7280;">#${index + 1}</span>
                <span class="badge-qualite ${interp.classe}">${interp.libelle}</span>
            </div>

            <div>
                <h3 style="font-size:1.3rem; margin-bottom:0.2rem;">${nomCourt}</h3>
                <p class="texte-secondaire" style="font-size:0.78rem;">${item.station?.city?.name || "Station locale"}</p>
                <div class="carte-swipe-valeur">${val !== null ? val : "—"} <span style="font-size:1rem; font-weight:500;">${val !== null ? info.unite : ""}</span></div>
                <p style="font-size:0.82rem; color:#064e3b; font-weight:600;">${diffMin}</p>
            </div>

            <div style="display:flex; gap:0.5rem; justify-content:space-between;">
                <button type="button" class="btn-action-secondaire btn-ouvrir-fav">Ouvrir</button>
                <button type="button" class="btn-retirer">Retirer</button>
            </div>
        `;

        carte.addEventListener("click", () => {
            if (index !== indexActif) allerACarte(index);
        });

        carte.querySelector(".btn-ouvrir-fav").addEventListener("click", (e) => {
            e.stopPropagation();
            localStorage.setItem("lieuChoisi", JSON.stringify(item.favori));
            window.location.href = "details.html";
        });

        carte.querySelector(".btn-retirer").addEventListener("click", (e) => {
            e.stopPropagation();
            const nouveauxFavoris = obtenirFavoris().filter(f => f.nom !== item.favori.nom);
            localStorage.setItem("favorisAir", JSON.stringify(nouveauxFavoris));
            donneesFavoris = donneesFavoris.filter(d => d.favori.nom !== item.favori.nom);
            afficherComparaison();
        });

        piste.appendChild(carte);

        const point = document.createElement("span");
        point.className = "point-page";
        point.addEventListener("click", () => allerACarte(index));
        pointsPagination.appendChild(point);
    });

    positionnerCartesSwipe();
}

// Navigation flèches + glissement tactile/souris
if (btnPrev) btnPrev.addEventListener("click", () => allerACarte(indexActif - 1));
if (btnNext) btnNext.addEventListener("click", () => allerACarte(indexActif + 1));

let debutX = 0;
if (piste) {
    piste.addEventListener("pointerdown", (e) => { debutX = e.clientX; });
    piste.addEventListener("pointerup", (e) => {
        const delta = e.clientX - debutX;
        if (delta < -45) allerACarte(indexActif + 1);
        else if (delta > 45) allerACarte(indexActif - 1);
    });
}

if (selectPolluant) selectPolluant.addEventListener("change", afficherComparaison);
if (selectOrdre) selectOrdre.addEventListener("change", afficherComparaison);

async function chargerToutesLesStationsFavorites() {
    const favoris = obtenirFavoris();
    donneesFavoris = [];

    if (favoris.length === 0) {
        afficherComparaison();
        return;
    }

    for (const fav of favoris) {
        try {
            const url = `https://api.waqi.info/feed/geo:${fav.lat};${fav.lon}/?token=${TOKEN_WAQI}`;
            const rep = await fetch(url);
            const json = await rep.json();
            donneesFavoris.push({
                favori: fav,
                station: json.status === "ok" ? json.data : null
            });
        } catch (err) {
            donneesFavoris.push({ favori: fav, station: null });
        }
    }

    afficherComparaison();
}

chargerToutesLesStationsFavorites();