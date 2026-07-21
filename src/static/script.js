// --- Map initialization centered on Wrocław ---

const map = L.map('map').setView([51.1079, 17.0385], 9);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
}).addTo(map);

// --- Station data: lookup by name and by ID ---

let stationsByName = {};
let stationsById = {};
let routeStopsLayer = L.layerGroup().addTo(map);

async function loadStations() {
    const response = await fetch('/api/stops');
    const stations = await response.json();

    const datalist = document.getElementById('station-list');

    stations.forEach(station => {
        stationsByName[station.name] = station;
        stationsById[station.id] = station;

        const option = document.createElement('option');
        option.value = station.name;
        datalist.appendChild(option);
    });
}

loadStations();

// --- Pre-fill the date and time field with the current time ---

function setCurrentTime() {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    document.getElementById('travel-time').value = now.toISOString().slice(0, 16);
}

setCurrentTime();

// --- Draw the route on the map ---

let currentRoute = null;

function drawRoute(segments) {
    if (currentRoute) {
        map.removeLayer(currentRoute);
    }

    const points = [];
    segments.forEach(segment => {
        const start = stationsById[segment.start_stop_id];
        const end = stationsById[segment.end_stop_id];
        if (start) points.push([start.lat, start.lon]);
        if (end) points.push([end.lat, end.lon]);
    });

    currentRoute = L.polyline(points, { color: '#1a3c6e', weight: 4 }).addTo(map);
    map.fitBounds(currentRoute.getBounds());
}

function showRouteStops(segments) {
    routeStopsLayer.clearLayers();

    if (!segments.length) {
        return;
    }

    const firstSegment = segments[0];
    const lastSegment = segments[segments.length - 1];
    const start = stationsById[firstSegment.start_stop_id];
    const end = stationsById[lastSegment.end_stop_id];

    if (start) {
        L.marker([start.lat, start.lon])
            .addTo(routeStopsLayer)
            .bindPopup(`Start: ${start.name}`);
    }

    if (end) {
        L.marker([end.lat, end.lon])
            .addTo(routeStopsLayer)
            .bindPopup(`End: ${end.name}`);
    }
}

// --- Render the segment list ---

function convertTime(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function groupRouteSegments(segments) {
    if (!segments.length) {
        return [];
    }

    const groupedSegments = [];
    let currentSegment = null;

    segments.forEach(segment => {
        if (!currentSegment || currentSegment.tripId !== segment.trip_id) {
            currentSegment = {
                tripId: segment.trip_id,
                routeName: segment.route_name || segment.trip_id,
                startStopId: segment.start_stop_id,
                endStopId: segment.end_stop_id,
                departureTime: segment.departure_time,
                arrivalTime: segment.arrival_time,
                segments: []
            };
            groupedSegments.push(currentSegment);
        } else {
            currentSegment.endStopId = segment.end_stop_id;
            currentSegment.arrivalTime = segment.arrival_time;
        }

        currentSegment.segments.push(segment);
    });

    return groupedSegments;
}

function showResult(data, searchTime) {
    const panel = document.getElementById('route-result');
    panel.innerHTML = '';
    panel.style.display = 'block';

    try {
        const time = searchTime ? new Date(searchTime) : new Date();
        const year = time.getFullYear();
        const month = String(time.getMonth() + 1).padStart(2, '0');
        const day = String(time.getDate()).padStart(2, '0');
        const hours = String(time.getHours()).padStart(2, '0');
        const minutes = String(time.getMinutes()).padStart(2, '0');
        const header = document.createElement('div');
        header.className = 'result-date';
        header.textContent = `Result for: ${year}-${month}-${day} ${hours}:${minutes}`;
        panel.appendChild(header);
    } catch (e) {
        console.error('Failed to parse time:', e);
    }

    if (data.error) {
        panel.innerHTML += `<div class="error">${data.error}</div>`;
        return;
    }

    const groupedSegments = groupRouteSegments(data.route);

    groupedSegments.forEach(segment => {
        const startName = stationsById[segment.startStopId]?.name || segment.startStopId;
        const endName = stationsById[segment.endStopId]?.name || segment.endStopId;

        const div = document.createElement('div');
        div.className = 'segment';
        div.innerHTML = `
            <div class="segment-route segment-route-main">${segment.routeName} ${startName} → ${endName}</div>
            <div class="segment-time">${convertTime(segment.departureTime)} - ${convertTime(segment.arrivalTime)}</div>
            <div class="segment-details"></div>
        `;

        const details = div.querySelector('.segment-details');
        segment.segments.forEach(segmentItem => {
            const detailStart = stationsById[segmentItem.start_stop_id]?.name || segmentItem.start_stop_id;
            const detailEnd = stationsById[segmentItem.end_stop_id]?.name || segmentItem.end_stop_id;
            const row = document.createElement('div');
            row.className = 'segment-item';
            row.innerHTML = `
                <div class="segment-item-route">${detailStart} → ${detailEnd}</div>
                <div class="segment-item-time">${convertTime(segmentItem.departure_time)} - ${convertTime(segmentItem.arrival_time)}</div>
            `;
            details.appendChild(row);
        });

        div.addEventListener('click', () => {
            div.classList.toggle('expanded');
        });

        panel.appendChild(div);
    });
}

// --- Form submission handler ---

document.getElementById('route-form').addEventListener('submit', async (event) => {
    event.preventDefault();

    const startName = document.getElementById('start-station').value;
    const endName = document.getElementById('end-station').value;
    const timeValue = document.getElementById('travel-time').value;

    const startStation = stationsByName[startName];
    const endStation = stationsByName[endName];

    if (!startStation || !endStation) {
        alert('Please choose stations from the suggestion list.');
        return;
    }

    const [datePart, timePart] = timeValue.split('T');
    const dateFormatted = datePart.replace(/-/g, '');

    routeStopsLayer.clearLayers();

    const response = await fetch('/api/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            start_stop_id: startStation.id,
            end_stop_id: endStation.id,
            start_time: timePart,
            date: dateFormatted
        })
    });

    const data = await response.json();

    showResult(data, timeValue);

    if (data.route) {
        drawRoute(data.route);
        showRouteStops(data.route);
    }
});