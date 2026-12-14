// --- 1. option villes,coordonnees position actuelle 
const tabVille = document.getElementById("tab-ville");
const tabCoords = document.getElementById("tab-coords");
const panneauVille = document.getElementById("panneau-ville");
const panneauCoords = document.getElementById("panneau-coords");
const boiteRecherche = document.getElementById("boite-recherche");
const inputVille = document.getElementById("input-ville");
const inputLat = document.getElementById("input-lat");
const inputLon = document.getElementById("input-lon");
const btnSubmitVille = document.getElementById("btn-submit-ville");

if (boiteRecherche) {
    boiteRecherche.addEventListener("click", (e) => {
        e.stopPropagation();
        boiteRecherche.classList.add("agrandie");
        if (btnSubmitVille) btnSubmitVille.style.display = "inline-block";
    });

    document.addEventListener("click", (e) => {
        if (!boiteRecherche.contains(e.target) && !inputVille.value.trim() && !inputLat.value.trim() && !inputLon.value.trim()) {
            boiteRecherche.classList.remove("agrandie");
            if (btnSubmitVille) btnSubmitVille.style.display = "none";
        }
    });
}

if (tabVille && tabCoords) {
    tabVille.addEventListener("click", (e) => {
        e.stopPropagation();
        tabVille.classList.add("actif");
        tabCoords.classList.remove("actif");
        panneauVille.classList.remove("panneau-cache");
        panneauCoords.classList.add("panneau-cache");
        inputVille.focus();
    });

    tabCoords.addEventListener("click", (e) => {
        e.stopPropagation();
        tabCoords.classList.add("actif");
        tabVille.classList.remove("actif");
        panneauCoords.classList.remove("panneau-cache");
        panneauVille.classList.add("panneau-cache");
        boiteRecherche.classList.add("agrandie");
        inputLat.focus();
    });
}

// --- 2. RECHERCHE PAR NOM DE VILLE 
const formVille = document.getElementById("form-ville");
const zoneSuggestions = document.getElementById("zone-suggestions");

if (formVille) {
    formVille.addEventListener("submit", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const requete = inputVille.value.trim();
        if (!requete) return;

        zoneSuggestions.innerHTML = "<p style='padding:0.6rem; color:#6b7280; font-size:0.88rem;'>Recherche en cours...</p>";

        try {
            const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(requete)}&limit=5`;
            const rep = await fetch(url);
            const resultats = await rep.json();

            if (!resultats || resultats.length === 0) {
                zoneSuggestions.innerHTML = "<p style='padding:0.6rem; color:#991b1b; font-size:0.88rem;'>Aucun lieu trouvé pour cette recherche.</p>";
                return;
            }

            const liste = document.createElement("ul");
            resultats.forEach((item) => {
                const li = document.createElement("li");
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "choix-lieu";
                btn.textContent = item.display_name;

                btn.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    localStorage.setItem("lieuChoisi", JSON.stringify({
                        nom: item.display_name,
                        lat: parseFloat(item.lat).toFixed(4),
                        lon: parseFloat(item.lon).toFixed(4)
                    }));
                    window.location.href = "details.html";
                });

                li.appendChild(btn);
                liste.appendChild(li);
            });

            zoneSuggestions.innerHTML = "";
            zoneSuggestions.appendChild(liste);
        } catch (err) {
            zoneSuggestions.innerHTML = "<p style='padding:0.6rem; color:#991b1b; font-size:0.88rem;'>Erreur de connexion lors de la recherche.</p>";
        }
    });
}

// --- 3. RECHERCHE PAR COORDONNÉES GPS  ---
const formCoords = document.getElementById("form-coords");
const zoneCoords = document.getElementById("zone-coords");

if (formCoords) {
    formCoords.addEventListener("submit", async (e) => {
        e.preventDefault();
        e.stopPropagation();

        const lat = parseFloat(inputLat.value.trim().replace(",", "."));
        const lon = parseFloat(inputLon.value.trim().replace(",", "."));

        if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            zoneCoords.innerHTML = "<p style='padding:0.6rem; color:#991b1b; font-size:0.88rem;'>Coordonnées invalides (Latitude entre -90 et 90, Longitude entre -180 et 180).</p>";
            return;
        }

        zoneCoords.innerHTML = "<p style='padding:0.6rem; color:#6b7280; font-size:0.88rem;'>Recherche du lieu correspondant...</p>";

        const propositions = [];

        try {
            const urlReverse = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`;
            const rep = await fetch(urlReverse);
            if (rep.ok) {
                const data = await rep.json();
                if (data && data.display_name) {
                    propositions.push({
                        nom: data.display_name,
                        lat: lat.toFixed(4),
                        lon: lon.toFixed(4)
                    });
                }
            }
        } catch (err) {
            // Si le géocodage inverse échoue, on garde uniquement la proposition par coordonnées brutes
        }

        propositions.push({
            nom: `Point GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
            lat: lat.toFixed(4),
            lon: lon.toFixed(4)
        });

        const liste = document.createElement("ul");
        propositions.forEach((prop) => {
            const li = document.createElement("li");
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "choix-lieu";
            btn.textContent = `${prop.nom} (${prop.lat}, ${prop.lon})`;

            btn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                localStorage.setItem("lieuChoisi", JSON.stringify(prop));
                window.location.href = "details.html";
            });

            li.appendChild(btn);
            liste.appendChild(li);
        });

        zoneCoords.innerHTML = "";
        zoneCoords.appendChild(liste);
    });
}

// --- 5. GÉOLOCALISATION ACTUELLE EN UN CLIC ---
const btnMaPosition = document.getElementById("btn-ma-position");

if (btnMaPosition) {
    btnMaPosition.addEventListener("click", (e) => {
        e.stopPropagation();

        if (!("geolocation" in navigator)) {
            zoneSuggestions.innerHTML = "<p style='padding:0.6rem; color:#991b1b; font-size:0.88rem;'>La géolocalisation n'est pas supportée par votre navigateur.</p>";
            return;
        }

        const texteOriginal = btnMaPosition.textContent;
        btnMaPosition.textContent = "Localisation en cours...";
        btnMaPosition.disabled = true;

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude.toFixed(4);
                const lon = position.coords.longitude.toFixed(4);
                let nomLieu = `Position actuelle (${lat}, ${lon})`;

                try {
                    const urlReverse = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`;
                    const rep = await fetch(urlReverse);
                    if (rep.ok) {
                        const data = await rep.json();
                        if (data && data.display_name) {
                            nomLieu = data.display_name;
                        }
                    }
                } catch (err) {
                    // Garde "Position actuelle (lat, lon)" si le géocodage inverse échoue
                }

                localStorage.setItem("lieuChoisi", JSON.stringify({
                    nom: nomLieu,
                    lat: lat,
                    lon: lon
                }));
                window.location.href = "details.html";
            },
            (erreur) => {
                btnMaPosition.textContent = texteOriginal;
                btnMaPosition.disabled = false;
                zoneSuggestions.innerHTML = "<p style='padding:0.6rem; color:#991b1b; font-size:0.88rem;'>Autorisez l'accès à votre position dans le navigateur pour utiliser cette option.</p>";
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    });
}

// --- 4. MENU DÉROULANT DES FAVORIS ---
const btnFavoris = document.getElementById("btn-cloche-favoris");
const menuFavoris = document.getElementById("menu-deroulant-favoris");
const listeDrop = document.getElementById("liste-favoris-dropdown");
const compteurBadge = document.getElementById("compteur-favoris");
const lienComparerMenu = document.getElementById("lien-comparer-menu");

function chargerMenuFavoris() {
    if (!compteurBadge || !listeDrop) return;

    let favoris = [];
    try {
        favoris = JSON.parse(localStorage.getItem("favorisAir")) || [];
    } catch (e) {
        favoris = [];
    }

    compteurBadge.textContent = favoris.length;
    listeDrop.innerHTML = "";

    if (favoris.length === 0) {
        listeDrop.innerHTML = '<p style="font-size:0.84rem; color:#6b7280; padding:0.4rem;">Aucune localisation enregistrée.</p>';
        if (lienComparerMenu) lienComparerMenu.style.display = "none";
        return;
    }

    if (lienComparerMenu) lienComparerMenu.style.display = "block";

    favoris.forEach((fav) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "item-favori-drop";
        btn.textContent = fav.nom.split(",")[0];
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            localStorage.setItem("lieuChoisi", JSON.stringify(fav));
            window.location.href = "details.html";
        });
        listeDrop.appendChild(btn);
    });
}

if (btnFavoris && menuFavoris) {
    btnFavoris.addEventListener("click", (e) => {
        e.stopPropagation();
        chargerMenuFavoris();
        menuFavoris.classList.toggle("ouvert");
    });

    document.addEventListener("click", (e) => {
        if (!menuFavoris.contains(e.target) && !btnFavoris.contains(e.target)) {
            menuFavoris.classList.remove("ouvert");
        }
    });
}

window.addEventListener("pageshow", chargerMenuFavoris);
chargerMenuFavoris();