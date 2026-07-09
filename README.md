# GTFS Route Planner: Dijkstra, A* & Tabu Search

This project implements a transit route planning system based on GTFS data from Koleje Dolnośląskie. It loads schedule files from the `data/` directory, builds a time-aware graph of connections, and applies multiple search strategies to find optimal routes.

## Overview

The project supports three main optimization goals:

- shortest travel time between two stops,
- minimum number of transfers,
- visit order optimization for multiple intermediate stops.

It is designed to work with real GTFS feeds and accepts either stop IDs or partial stop names when resolving locations.

## Project Structure

- `src/main.py` - application entry point and command-line interface,
- `src/gtfs/loader.py` - GTFS file loading,
- `src/gtfs/graph_builder.py` - graph construction from timetable data,
- `src/gtfs/models.py` - GTFS data models,
- `src/algorithms/dijkstra.py` - Dijkstra-based route search,
- `src/algorithms/astar.py` - A* search for time and transfer optimization,
- `src/algorithms/tabu_search.py` - Tabu Search variants for multi-stop routing,
- `data/` - GTFS input files.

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
- no external dependencies beyond the Python standard library.

## How It Works

1. GTFS data is loaded from the `data/` directory.
2. Active services are filtered using the selected date.
3. A directed graph of transit connections is built from stop times.
4. The selected algorithm searches for the best route.
5. The result includes the route, arrival time, number of transfers, and computation time.

## Algorithms

### Dijkstra

Finds the fastest route between two stops while respecting departure times.

### A*

Supports two criteria:

- `t` - minimize travel time,
- `p` - minimize transfers.

### Tabu Search

Optimizes the order of visiting multiple stops. The route is evaluated as a loop:
start -> intermediate stops -> start.

## Usage

Run the program from the `src/` directory:

```powershell
cd c:\Users\mikol\Lista1-final\src
python main.py --help
```

Example commands:

```powershell
python main.py dijkstra --start 1413291 --end 1413182 --time 08:00
python main.py astar --start 1413291 --end 1413182 --criteria t --time 08:00
python main.py astar --start 1413291 --end 1413182 --criteria p --time 08:00
python main.py tabu_search --start 1413291 --targets "1413182;1413145;1413141" --criteria t --time 08:00
```

Available parameters:

- `--start` - starting stop, either an ID or a partial name,
- `--end` - destination stop, either an ID or a partial name,
- `--targets` - semicolon-separated list of stops for Tabu Search,
- `--criteria` - optimization criterion (`t` or `p`),
- `--time` - departure time in `HH:MM` format,
- `--date` - travel date in `YYYYMMDD` format.

If `--date` is omitted, the current date is used.

## Author
Mikołaj Miedziak