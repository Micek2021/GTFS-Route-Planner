# GTFS Route Planner: Dijkstra, A\* & Tabu Search

This project implements a transit route planning system based on GTFS data from Koleje Dolnośląskie. It loads schedule files from the `data/` directory, builds a time-aware graph of connections, and applies multiple search strategies to find optimal routes.

The main interface is a Flask-based web application for browsing routes in the browser. A command-line interface is also available for direct use, but the README focuses on the web app.

## Overview

The project supports three main optimization goals:

- shortest travel time between two stops,
- minimum number of transfers,
- visit order optimization for multiple intermediate stops.

It is designed to work with real GTFS feeds and accepts either stop IDs or partial stop names when resolving locations.

## Project Structure

- `src/main.py` - command-line entry point,
- `src/app.py` - Flask web application and JSON API,
- `src/gtfs/loader.py` - GTFS file loading,
- `src/gtfs/graph_builder.py` - graph construction from timetable data,
- `src/gtfs/models.py` - GTFS data models,
- `src/algorithms/dijkstra.py` - Dijkstra-based route search,
- `src/algorithms/astar.py` - A\* search for time and transfer optimization,
- `src/algorithms/tabu_search.py` - Tabu Search variants for multi-stop routing,
- `data/` - GTFS input files.

## Web Application

The web interface is implemented in Flask in `src/app.py`.

It provides:

- `GET /` - serves the HTML frontend,
- `GET /api/stops` - returns the available stops for the station selector,
- `POST /api/route` - calculates a route between two stops using A\* time optimization.

The frontend uses Leaflet for map rendering and a small JavaScript client in `src/static/script.js` to call the Flask API.

To run the web app:

```powershell
cd ./src
python app.py
```

Then open the local address printed by Flask in the browser.

## Screenshots

The repository includes example route visualizations in `screenshots/`.

![Rawicz to Legnica route](screenshots/Rawicz_Legnica_Route.png)

![Rawicz to Wroclaw route](screenshots/Rawicz_Wroclaw_Route.png)

## Data Files

The application reads the following GTFS files from `data/`:

- `routes.txt`
- `stops.txt`
- `trips.txt`
- `stop_times.txt`
- `calendar.txt`
- `calendar_dates.txt`
- `agency.txt`
- `feed_info.txt`

The core graph construction relies on `routes.txt`, `stops.txt`, `trips.txt`, `stop_times.txt`, `calendar.txt`, and `calendar_dates.txt`.

## Requirements

- Python 3.10 or newer,
- Flask for the web application.

The command-line tools use only the Python standard library, while the browser-based UI additionally requires Flask.

## How It Works

1. GTFS data is loaded from the `data/` directory.
2. Active services are filtered using the selected date.
3. A directed graph of transit connections is built from stop times.
4. The selected algorithm searches for the best route.
5. The result includes the route, arrival time, number of transfers, and computation time.

## Algorithms

### Dijkstra

Finds the fastest route between two stops while respecting departure times.

### A\*

Supports two criteria:

- `t` - minimize travel time,
- `p` - minimize transfers.

### Tabu Search

Optimizes the order of visiting multiple stops. The route is evaluated as a loop:
start -> intermediate stops -> start.

## Command Line

The command-line tools are available from the `src/` directory via `python main.py --help`.

CLI arguments support start and end stops, a semicolon-separated target list for Tabu Search, the optimization criterion, departure time, and an optional travel date in `YYYYMMDD` format.

## Author

Mikołaj Miedziak
