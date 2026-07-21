// --- Inicjalizacja mapy, wycentrowanej na Wrocławiu ---

const mapa = L.map('mapa').setView([51.1079, 17.0385], 9);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
}).addTo(mapa);

// --- Dane stacji: lookup po nazwie i po id ---

let stacjeByNazwa = {};  
let stacjeById = {};
let warstwaPrzystankowTrasy = L.layerGroup().addTo(mapa);

async function zaladujStacje() {
    const odpowiedz = await fetch('/api/stops');
    const stacje = await odpowiedz.json();

    const datalist = document.getElementById('lista-stacji');

    stacje.forEach(stacja => {
        stacjeByNazwa[stacja.nazwa] = stacja;
        stacjeById[stacja.id] = stacja;

        const opcja = document.createElement('option');
        opcja.value = stacja.nazwa;
        datalist.appendChild(opcja);
    });
}

zaladujStacje();

// --- Prewypełnienie pola data+godzina aktualnym czasem ---

function ustawTerazniejszyCzas() {
    const teraz = new Date();
    teraz.setMinutes(teraz.getMinutes() - teraz.getTimezoneOffset());
    document.getElementById('czas-podrozy').value = teraz.toISOString().slice(0, 16);
}

ustawTerazniejszyCzas();

// --- Rysowanie trasy na mapie ---

let aktualnaTrasa = null; 

function narysujTrase(odcinki) {
    if (aktualnaTrasa) {
        mapa.removeLayer(aktualnaTrasa);
    }

    const punkty = [];
    odcinki.forEach(odcinek => {
        const start = stacjeById[odcinek.start_stop_id];
        const koniec = stacjeById[odcinek.end_stop_id];
        if (start) punkty.push([start.lat, start.lon]);
        if (koniec) punkty.push([koniec.lat, koniec.lon]);
    });

    aktualnaTrasa = L.polyline(punkty, { color: '#1a3c6e', weight: 4 }).addTo(mapa);
    mapa.fitBounds(aktualnaTrasa.getBounds());
}

function pokazPrzystankiTrasy(odcinki) {
    warstwaPrzystankowTrasy.clearLayers();

    if (!odcinki.length) {
        return;
    }

    const pierwszyOdcinek = odcinki[0];
    const ostatniOdcinek = odcinki[odcinki.length - 1];
    const start = stacjeById[pierwszyOdcinek.start_stop_id];
    const koniec = stacjeById[ostatniOdcinek.end_stop_id];

    if (start) {
        L.marker([start.lat, start.lon])
            .addTo(warstwaPrzystankowTrasy)
            .bindPopup(`Start: ${start.nazwa}`);
    }

    if (koniec) {
        L.marker([koniec.lat, koniec.lon])
            .addTo(warstwaPrzystankowTrasy)
            .bindPopup(`Koniec: ${koniec.nazwa}`);
    }
}

// --- Wyświetlanie listy odcinków ---

function convertTime(minuty) {
    const h = Math.floor(minuty / 60);
    const m = minuty % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function zgrupujSegmentyTrasy(odcinki) {
    if (!odcinki.length) {
        return [];
    }

    const segmenty = [];
    let aktualnySegment = null;

    odcinki.forEach(odcinek => {
        if (!aktualnySegment || aktualnySegment.tripId !== odcinek.trip_id) {
            aktualnySegment = {
                tripId: odcinek.trip_id,
                routeName: odcinek.route_name || odcinek.trip_id,
                startStopId: odcinek.start_stop_id,
                endStopId: odcinek.end_stop_id,
                departureTime: odcinek.departure_time,
                arrivalTime: odcinek.arrival_time,
                odcinki: []
            };
            segmenty.push(aktualnySegment);
        } else {
            aktualnySegment.endStopId = odcinek.end_stop_id;
            aktualnySegment.arrivalTime = odcinek.arrival_time;
        }

        aktualnySegment.odcinki.push(odcinek);
    });

    return segmenty;
}

function pokazWynik(dane, czasWyszukiwania) {
    const panel = document.getElementById('wynik-trasy');
    panel.innerHTML = '';
    panel.style.display = 'block';

    try {
        const czas = czasWyszukiwania ? new Date(czasWyszukiwania) : new Date();
        const y = czas.getFullYear();
        const m = String(czas.getMonth() + 1).padStart(2, '0');
        const d = String(czas.getDate()).padStart(2, '0');
        const hh = String(czas.getHours()).padStart(2, '0');
        const mm = String(czas.getMinutes()).padStart(2, '0');
        const naglowek = document.createElement('div');
        naglowek.className = 'wynik-data';
        naglowek.textContent = `Wynik dla: ${y}-${m}-${d} ${hh}:${mm}`;
        panel.appendChild(naglowek);
    } catch (e) {
        console.error('Błąd parsowania czasu:', e);
    }

    if (dane.error) {
        panel.innerHTML += `<div class="blad">${dane.error}</div>`;
        return;
    }

    const segmenty = zgrupujSegmentyTrasy(dane.route);

    segmenty.forEach(segment => {
        const nazwaStart = stacjeById[segment.startStopId]?.nazwa || segment.startStopId;
        const nazwaKoniec = stacjeById[segment.endStopId]?.nazwa || segment.endStopId;

        const div = document.createElement('div');
        div.className = 'odcinek';
        div.innerHTML = `
            <div class="odcinek-trasa odcinek-trasa-glowna">${segment.routeName} ${nazwaStart} → ${nazwaKoniec}</div>
            <div class="odcinek-czas">${convertTime(segment.departureTime)} - ${convertTime(segment.arrivalTime)}</div>
            <div class="odcinek-szczegoly"></div>
        `;

        const szczegoly = div.querySelector('.odcinek-szczegoly');
        segment.odcinki.forEach(odcinek => {
            const szczegolStart = stacjeById[odcinek.start_stop_id]?.nazwa || odcinek.start_stop_id;
            const szczegolKoniec = stacjeById[odcinek.end_stop_id]?.nazwa || odcinek.end_stop_id;
            const wiersz = document.createElement('div');
            wiersz.className = 'odcinek-maly';
            wiersz.innerHTML = `
                <div class="odcinek-maly-trasa">${szczegolStart} → ${szczegolKoniec}</div>
                <div class="odcinek-maly-czas">${convertTime(odcinek.departure_time)} - ${convertTime(odcinek.arrival_time)}</div>
            `;
            szczegoly.appendChild(wiersz);
        });

        div.addEventListener('click', () => {
            div.classList.toggle('rozwiniety');
        });

        panel.appendChild(div);
    });
}

// --- Obsługa wysyłki formularza ---

document.getElementById('formularz-trasy').addEventListener('submit', async (event) => {
    event.preventDefault();

    const nazwaStart = document.getElementById('stacja-start').value;
    const nazwaKoniec = document.getElementById('stacja-koniec').value;
    const czasWartosc = document.getElementById('czas-podrozy').value; 
    
    const stacjaStart = stacjeByNazwa[nazwaStart];
    const stacjaKoniec = stacjeByNazwa[nazwaKoniec];

    if (!stacjaStart || !stacjaKoniec) {
        alert('Wybierz stacje z podpowiedzi listy.');
        return;
    }

    const [dataCzesc, godzinaCzesc] = czasWartosc.split('T');
    const dateFormatted = dataCzesc.replace(/-/g, '');

    warstwaPrzystankowTrasy.clearLayers();

    const odpowiedz = await fetch('/api/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            start_stop_id: stacjaStart.id,
            end_stop_id: stacjaKoniec.id,
            start_time: godzinaCzesc,
            date: dateFormatted
        })
    });

    const dane = await odpowiedz.json();

    pokazWynik(dane, czasWartosc);

    if (dane.route) {
        narysujTrase(dane.route);
        pokazPrzystankiTrasy(dane.route);
    }
});