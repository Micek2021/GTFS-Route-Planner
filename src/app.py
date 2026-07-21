from flask import Flask, request, jsonify, render_template
from gtfs.graph_builder import build_graph, edges_to_adjacency_list
from gtfs.loader import load_stops_without_parent, load_all
from algorithms.astar import astar_time
from pathlib import Path
from dataclasses import asdict
import datetime

app = Flask(__name__)

data_dir = Path(__file__).parent.parent / 'data'
stops_without_parents = load_stops_without_parent(data_dir)
routes, stops, trips, stop_times, calendars, calendar_dates = load_all(data_dir)

@app.route('/api/stops', methods=['GET'])
def get_stops():
    return jsonify([
        {"id": stop.stop_id, "nazwa": stop.stop_name, "lat": stop.stop_lat, "lon": stop.stop_lon}
        for stop in stops_without_parents.values()
    ])

@app.route('/api/route', methods=['POST'])
def get_route():
    data = request.get_json()

    if not data:
        return jsonify({"error": "Brak danych JSON w requeście"}), 400

    start_stop_id = data.get('start_stop_id')
    end_stop_id = data.get('end_stop_id')
    start_time_str = data.get('start_time')
    date_str = data.get('date')

    if not all([start_stop_id, end_stop_id]):
        return jsonify({"error": "Missing required parameters"}), 400

    if not date_str:
        date_str = datetime.datetime.now().strftime('%Y%m%d')
    else:
        try:
            datetime.datetime.strptime(date_str, '%Y%m%d')
        except ValueError:
            return jsonify({"error": "Zły format daty, użyj YYYYMMDD"}), 400

    if not start_time_str:
        teraz = datetime.datetime.now()
        start_time = teraz.hour * 60 + teraz.minute
        start_time_str = teraz.strftime('%H:%M')  
    else:
        try:
            h, m = map(int, start_time_str.split(':'))
            start_time = h * 60 + m
        except ValueError:
            return jsonify({"error": "Zły format start_time, użyj HH:MM"}), 400
    
    if start_stop_id not in stops:
        return jsonify({"error": f"Nieznana stacja startowa: {start_stop_id}"}), 404
    if end_stop_id not in stops:
        return jsonify({"error": f"Nieznana stacja końcowa: {end_stop_id}"}), 404

    try:
        h, m = map(int, start_time_str.split(':'))
        start_time = h * 60 + m
    except ValueError:
        return jsonify({"error": "Zły format start_time, użyj HH:MM"}), 400

    graph = edges_to_adjacency_list(build_graph(routes, stops, trips, stop_times, calendars, calendar_dates, date_str))

    route = astar_time(graph, start_stop_id, end_stop_id, start_time, stops)

    if not route:
        return jsonify({"error": "Nie znaleziono trasy"}), 404

    return jsonify({
        "route": [asdict(edge) for edge in route],
        "start_stop_id": start_stop_id,
        "end_stop_id": end_stop_id,
        "start_time": start_time_str
    })
    
@app.route('/')
def index():
    return render_template('index.html')

if __name__ == '__main__':
    app.run(debug=True, port=5051)