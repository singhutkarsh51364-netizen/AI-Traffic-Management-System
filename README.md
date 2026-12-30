# Navira – Road Accident Risk Map

Navira is a full-stack web app that shows road risk on a map, plans a driving route, and warns
the driver about roads with recorded accidents.

**Live site:** https://navira.runasp.net (free hosting, so the first page can take a few seconds)

> **Student project.** The accident places come from news, government and police reports
> and cover only a small part of India. No mark on the map does not mean that a road is safe. Roads whose name starts with DEMO are made-up samples.
> Risk scores come from simple rules and are **not** accident probabilities. Do not use
> this app for real driving decisions.

![Admin overview](docs/images/admin-overview.jpg)
![Trip route with risk areas](docs/images/trip-route.jpg)

## Features

**Guest and User**
- Choose a start and destination by search, GPS or map click
- See the driving route, distance, time and turn directions; pick one if several exist
- See which accident-prone areas the route passes, and how much of it has risk data
- Follow the route with live GPS, or preview it, with voice and on-screen risk alerts
- See which way has fewer known risks when routes split
- See reported accident black spots in Ghaziabad with their source and date
- See 4,590 recorded accident places in Kerala, 92 black spots in Mohali and 2,898 deadly
  crashes across India that a newspaper reported
- Get a warning before sharp bends anywhere in India, found from the shape of the road
- With an account: report an accident, which appears only after the Admin approves it

**Admin**
- Totals by risk level, search, risk filter, road details and the reasons for each score
- Add and edit roads, and choose their start and end on the map
- Add, filter and delete traffic and accident records; scores update at once
- Approve or delete accident reports from users
- Change the password and turn on a second login step with an authenticator app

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
| `database` | Repeatable scripts for the real places and the demo roads |
| `ml-service` | Experimental Python prediction service and training scripts |
| `deploy` | Script that builds the app into one package |
| `docs` | Demo script, resume points and the [hosting guide](docs/HOSTING.md) |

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

2. Create the database tables, then add the real places and the demo roads:

   ```powershell
   dotnet tool install --global dotnet-ef
   dotnet ef database update --project backend\TrafficManagement.API
   sqlcmd -S localhost -d TrafficManagementDB -E -C -b -f 65001 -i database\real-places.sql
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

Changing a password in the settings file does not change an existing login. The Admin can
change it on the **Security** page.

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
| `GET /api/health` | Everyone | Whether the database works, with an error code if not |
| `POST /api/auth/register` | Everyone | Create an ordinary User account |
| `GET /api/auth/me` | Logged in | Current login |
| `GET /api/roads`, `GET /api/roads/{id}` | Admin | Roads |
| `POST /api/roads`, `PUT /api/roads/{id}` | Admin | Add or edit a road |
| `GET /api/TrafficData` | Admin | Traffic history |
| `POST /api/TrafficData`, `DELETE /api/TrafficData/{id}` | Admin | Add or delete a traffic record |
| `GET /api/Accidents`, `GET /api/Accidents/{id}` | Admin | Accident history |
| `POST /api/Accidents`, `DELETE /api/Accidents/{id}` | Admin | Add or delete an accident |
| `GET /api/Predictions`, `GET /api/Predictions/{id}` | Admin | Saved experimental predictions |
| `POST /api/Predictions`, `POST /api/Predictions/predict-accident` | Admin | Experimental ML predictions |

## Security

- Passwords are stored as hashes. New accounts always get the User role, and only the Admin
  can read or change raw records. A test checks that every new API action needs the Admin
  unless it is listed as open.
- The Admin can turn on a second login step (6-digit codes, RFC 6238). Each code works once,
  and 5 wrong codes in 15 minutes pause it. The key is stored in the database.
- A login stops working when the password, role or second step of the account changes. An
  Admin login lasts 2 hours at most.
- Each address can try 10 logins per minute, create 10 accounts per hour and send 300
  requests per minute. After 20 wrong passwords in 15 minutes, login for that account pauses.
- Online, login needs HTTPS. Page scripts cannot read the login cookie, and other websites
  cannot use it to change data.
- The browser may load code only from this site and contact only the map, search and route
  services. If you change `VITE_SEARCH_URL` or `VITE_ROUTE_URL`, also change
  `Middleware/SecurityMiddleware.cs`.

Known gaps: accounts have no email address, so a forgotten password cannot be reset, and
ordinary users have no page yet to change a password or delete an account. Someone who knows a username can
pause its login by sending wrong passwords, so do not use an easy Admin name.

## Machine learning: results and why the app does not use it for risk

**All-India test.** A new model learned from 2,744 deadly crashes in the news and 4,239
ordinary places, using road type, bends, junctions and bridges. On states it had never seen,
it scored AUC 0.86, but the road type alone already scored 0.83. Between roads of the same
type it scored only 0.62, where 0.5 is guessing. The scripts are in `ml-service/india`. The
rest of this section is about the earlier tests with other data.

The map and alerts use the visible rules above, not machine learning. Admins can see the
results below on the **Experimental ML** page. No model trained
so far is good enough to warn drivers.

**What was wrong with the first model.** The Chattanooga (USA) sensor dataset gives each
accident about 24 comparison days at the same place, weekday and time. The first XGBoost
model looked only at raw sensor values and split these related records randomly between
training and testing. The new script, `train_unusual_traffic_model.py`, compares each day
with the usual traffic on the other days, and keeps related records together.

In its original test the first model had precision 0.034, recall 0.361 and average
precision 0.043. I then compared five model types using training data only. A simple
logistic regression did best, and it was tested on accidents it had never seen.

Results on 179 accidents (4,508 records) that were kept out of training:

| Model | Uses data up to | AUC (0.5 = guessing) | Average precision (guessing = 0.040) | Precision | Recall |
|---|---|---|---|---|---|
| First XGBoost recipe, retrained | the reported time | 0.502 | 0.040 | 0.039 | 0.140 |
| New model | the reported time | 0.598 | 0.066 | 0.077 | 0.184 |
| New model | 5 minutes before | 0.576 (95% range 0.534 to 0.619) | 0.062 | 0.066 | 0.162 |

The new model finds a small real pattern, but about 93 of 100 warnings would still be
false and it misses about 84 of 100 accidents. Other limits:

- About 4% of the records are accidents because of how the dataset was made. On real roads
  accidents are far rarer, so precision would be much lower.
- "Usual traffic" was calculated from days before and after, which a live system cannot do.
- The data is from motorways in one US city, not from Indian roads.
- The weather column cannot help: comparison days carry the weather of the accident day.

The Indian roads dataset (20,000 rows) contains only accidents, so it cannot teach a model
when accidents do not happen. A severity model on it scored AUC 0.50, the same as guessing.

A useful model would need real local accident records with place, date and time, plus
traffic, weather and road data for the same roads, including the times with no accident.

The Python service still runs on its own for experiments, with an older model trained on
a very small dataset:

```powershell
cd ml-service
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

Datasets and large models are not in this repository.

## Limitations

- No open accident dataset with map positions was found for Ghaziabad. The government's
  [list of black spots from 2016 to 2018](https://www.data.gov.in/resource/states-wise-list-top-ten-black-spots-2016-2018)
  has place names and accident counts, but no coordinates.
- The reported black spots cover 11 of the 24 places that two news reports name. The other
  places could not be found on the map with confidence. Positions are approximate, and the
  reports give no accident counts, so these places have no score.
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

## Data sources

- Deadly crashes across India, 2022 and 2023:
  [Media Reported Road Traffic Crash Data](https://data.mendeley.com/datasets/bc5sv6wnd9/7) by
  Ashutosh Ashutosh and Sai Chand, IIT Delhi, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  Changed: only the position, place name, month and number of deaths are kept, and positions are rounded.
- Kerala, 2018 to 2020: [Kerala Legislative Assembly reply, February 2025](https://www.niyamasabha.org/codes/15kla/session_13/ans/13-02-2025/Rcd%20on%2020.02.25/u01768-130225-13-15.pdf).
- Mohali, 2016 to 2018: [police report, September 2019](https://sasnagar.punjabpolice.gov.in/pdf/Road%20Accident%20Analysis.pdf).

The Kerala and Mohali files are not in this repository, because the reports do not state
their terms of use. `ml-service/india` has the scripts that make them from the reports.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
Routes by [OSRM](https://project-osrm.org/).
