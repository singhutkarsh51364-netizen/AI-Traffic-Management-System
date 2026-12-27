# Three-minute demo script

Before you start: run the API and the website, and check that you have internet.

1. **Introduce it (20 seconds).** "This app shows road risk on a map and warns drivers
   about roads with recorded accidents. I used React, ASP.NET Core and SQL Server. The
   data you see is sample data."
2. **Plan a trip (60 seconds).** Click **Continue as guest**. Search `Raj Nagar Ghaziabad`
   as the start and `Govindpuram Ghaziabad` as the destination. Point at the route card:
   it names the accident-prone area and says how much of the route has data.
3. **Drive it (40 seconds).** Click **Start demo drive** with the sound on. Wait for the
   spoken Medium risk alert. Say: "It never says a road is safe, because a missing
   record does not prove safety."
4. **Show the Admin side (45 seconds).** Log in as Admin. Click a road and read the
   reasons for its score. Add a High-severity accident to DEMO - Garden Road, open
   **Overview**, and show the score going from 10 to 40. Then delete that record.
5. **Close honestly (15 seconds).** "I also trained an XGBoost model. Its test precision
   was about 3 percent, so I kept simple, tested rules instead of showing predictions I
   could not trust."

## Questions you may get

- **Why rules and not AI?** The model did worse than a simple baseline on accuracy, and
  wrong warnings are harmful. The rules can be read, explained and tested.
- **How are logins protected?** Passwords are hashed, the login cookie cannot be read by
  JavaScript, the API checks the Admin role, and login tries are limited.
- **What happens when data is missing?** The road shows Unknown, or "Not enough data".
- **What would you do next?** Get verified accident data and real road shapes.

# Resume points

- Built a full-stack road-risk and trip-planning app with React, ASP.NET Core Web API,
  Entity Framework Core and SQL Server, with separate Admin, User and Guest access.
- Developed route planning with OpenStreetMap and OSRM, including GPS tracking, turn
  directions and spoken alerts near roads with recorded accidents.
- Created explainable risk-scoring rules and input checks, covered by automated tests.
- Trained and evaluated an XGBoost model on imbalanced traffic data, and chose rule-based
  scoring after the model failed to beat a simple baseline on accuracy.
- Secured the API with hashed passwords, role checks and login rate limiting.
