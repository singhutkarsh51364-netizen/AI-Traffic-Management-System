# AI Traffic Management System

A full-stack web app that shows road risk on a map, plans a driving route, and warns
the driver about roads with recorded accidents.

> **Demo project.** The roads, traffic and accidents in the seed data are samples.
> Risk scores come from simple rules and are **not** accident probabilities. Do not use
> this app for real driving decisions.

![Admin overview](docs/images/admin-overview.jpg)
![Trip with risk status](docs/images/trip-alert.jpg)

## Features

**Guest and User**
- Choose a start and destination by search, GPS or map click
- See the driving route, distance, time and turn directions; pick one if several exist
- See which accident-prone areas the route passes, and how much of it has risk data
- Follow the route with GPS or a demo drive, with voice and on-screen risk alerts

**Admin**
- Totals by risk level, search, risk filter, road details and the reasons for each score
- Add and edit roads, and choose their start and end on the map
- Add, filter and delete traffic and accident records; scores update at once

## Architecture

```mermaid
flowchart LR
    B["Browser<br/>React, Leaflet"] -->|"/api, login cookie"| A["ASP.NET Core API<br/>C#"]
    A -->|"EF Core"| D[("SQL Server")]
    A -.->|"optional, experimental"| M["ML service<br/>Python, FastAPI"]
    B -->|"map images, place search"| O["OpenStreetMap,<br/>Nominatim"]
    B -->|"driving routes"| R["OSRM"]
```

| Folder | Contents |
|---|---|
| `backend/TrafficManagement.API` | API, database models, migrations, scoring rules |
| `backend/TrafficManagement.Tests` | Unit tests for scoring and input checks |
| `frontend` | React app and unit tests for route and alert logic |
| `database` | Repeatable demo data script |
| `ml-service` | Experimental Python prediction service and training scripts |
| `deploy` | Script that builds the app into one package |
| `docs` | Demo script and resume points |

## How the risk score works

| Rule | Points |
|---|---|
| High congestion | +40 |
| Medium congestion | +20 |
| Each recorded accident | +10 (30 at most) |
| Any High-severity accident | +20 |
| Average speed above the speed limit | +10 |

60 or more is **High**, 30 to 59 is **Medium**, and below 30 is **Low**. A road without
traffic data is **Unknown**, unless its accidents alone reach Medium. The app never says
that a road is safe, because a missing record does not prove safety. The rules are in
[RiskScorer.cs](backend/TrafficManagement.API/Services/RiskScorer.cs).

## Run it on Windows

You need the .NET 11 SDK, Node.js and SQL Server. Run the commands from the project folder.

1. Create `backend\TrafficManagement.API\appsettings.Development.json`. Git ignores this
   file. Use your own server name and passwords:

   ```json
   {
     "ConnectionStrings": {
       "DefaultConnection": "Server=localhost;Database=TrafficManagementDB;Trusted_Connection=True;TrustServerCertificate=True;"
     },
     "SeedLogins": {
       "Admin": { "Username": "admin", "Password": "CHOOSE-A-PASSWORD" },
       "User": { "Username": "user", "Password": "CHOOSE-ANOTHER-PASSWORD" }
     }
   }
   ```

2. Create the database tables and add the demo roads:

   ```powershell
   dotnet tool install --global dotnet-ef
   dotnet ef database update --project backend\TrafficManagement.API
   sqlcmd -S localhost -E -C -b -i database\seed-demo-roads.sql
   ```

3. Start the API. It creates the two logins the first time:

   ```powershell
   dotnet run --project backend\TrafficManagement.API --urls "http://localhost:5294"
   ```

4. Start the website in a second window, then open http://localhost:5173:

   ```powershell
   cd frontend
   npm.cmd install
   npm.cmd run dev
   ```

Changing a password in the settings file does not change an existing login.

## Tests

```powershell
dotnet test backend\TrafficManagement.Tests -c Release
npm.cmd test --prefix frontend
npm.cmd run lint --prefix frontend
```

## API

| Method and path | Who | Purpose |
|---|---|---|
| `GET /api/road-risk` | Everyone | Active roads with risk level, score and reasons |
| `POST /api/auth/login`, `POST /api/auth/logout` | Everyone | Start or end a login |
| `GET /api/auth/me` | Logged in | Current login |
| `GET /api/roads`, `GET /api/roads/{id}` | Logged in | Roads |
| `POST /api/roads`, `PUT /api/roads/{id}` | Admin | Add or edit a road |
| `GET /api/TrafficData` | Logged in | Traffic history |
| `POST /api/TrafficData`, `DELETE /api/TrafficData/{id}` | Admin | Add or delete a traffic record |
| `GET /api/Accidents`, `GET /api/Accidents/{id}` | Logged in | Accident history |
| `POST /api/Accidents`, `DELETE /api/Accidents/{id}` | Admin | Add or delete an accident |
| `GET /api/Predictions`, `GET /api/Predictions/{id}` | Logged in | Saved experimental predictions |
| `POST /api/Predictions`, `POST /api/Predictions/predict-accident` | Admin | Experimental ML predictions |

Passwords are stored as hashes, and login tries are limited to 10 per minute per address.

## Machine learning: results and why the app does not use it for risk

An XGBoost model was trained on a Chattanooga traffic dataset (5,597 training,
1,866 validation and 1,866 test records). On the test set it reached:

| Precision | Recall | F1 | Average precision | Accuracy |
|---|---|---|---|---|
| 0.034 | 0.361 | 0.062 | 0.043 | 0.576 |

Always answering "no accident" gives 0.961 accuracy, so this model is **not** good enough
to warn drivers. The map uses the visible rules above instead. The Python service still
runs on its own for experiments, with an older model trained on a very small dataset:

```powershell
cd ml-service
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

Datasets and large models are not in this repository.

## Limitations

- Demo roads are straight lines with placeholder coordinates, not real road shapes.
- Traffic records are historical. There is no live traffic feed.
- Raw accident counts depend on road length, traffic volume and how many accidents get
  reported. The score does not correct for this.
- A route is matched to a road when it passes within 100 metres, so a parallel or crossing
  road can also trigger an alert.
- Place search and routes use free public servers meant for light use. A busy app needs
  its own servers or a paid plan (`VITE_SEARCH_URL`, `VITE_ROUTE_URL`).

## Future improvements

- Verified accident data and real road shapes
- Scores that account for traffic volume and road length
- A validated model, used only if it clearly beats a simple baseline
- Automatic tests on GitHub for every change

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
Routes by [OSRM](https://project-osrm.org/).
