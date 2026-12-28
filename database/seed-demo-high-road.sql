/*
  DEMO SEED DATA for the online copy only.
  Adds one made-up High risk road, so visitors can see all three colours.
  NH-24 is not used online, because it is the name of a real highway.

  Expected score: 70 (High congestion 40, one accident 10, High severity 20).
  Safe to run many times. It never updates or deletes anything.
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

DECLARE @City nvarchar(100) = N'Ghaziabad';
DECLARE @Road nvarchar(100) = N'DEMO - Station Road';

INSERT INTO dbo.Roads
    (RoadName, City, RoadType, LengthKm, NumberOfLanes, SpeedLimit, IsActive,
     StartLatitude, StartLongitude, EndLatitude, EndLongitude)
SELECT @Road, @City, N'Urban Road', 1.8, 4, 60.0, 1, 28.6690, 77.4530, 28.6750, 77.4700
WHERE NOT EXISTS (SELECT 1 FROM dbo.Roads WHERE RoadName = @Road AND City = @City);

DECLARE @Id int = (SELECT MIN(Id) FROM dbo.Roads WHERE RoadName = @Road AND City = @City);

INSERT INTO dbo.TrafficDataRecords
    (RoadId, VehicleCount, AverageSpeed, CongestionLevel, RecordedAt)
SELECT @Id, 1500, 25.0, N'High', '2026-12-13T17:00:00'
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.TrafficDataRecords
    WHERE RoadId = @Id AND RecordedAt = '2026-12-13T17:00:00');

INSERT INTO dbo.Accidents
    (RoadId, AccidentDateTime, Severity, WeatherCondition, LightCondition,
     Description, VehiclesInvolved)
SELECT @Id, '2026-12-10T19:00:00', N'High', N'Clear', N'Night',
       N'DEMO DATA - sample serious collision', 2
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Accidents
    WHERE RoadId = @Id AND AccidentDateTime = '2026-12-10T19:00:00');

COMMIT TRANSACTION;
GO
