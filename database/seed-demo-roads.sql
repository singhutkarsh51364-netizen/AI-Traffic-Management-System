/*
  DEMO SEED DATA - AI Traffic Management System
  ------------------------------------------------------------
  Adds two sample road segments so the map can show every colour:

    NH-24 (already in your database)   High    red
    DEMO - Market Road                 Medium  yellow   expected score 40
    DEMO - Garden Road                 Low     green    expected score 10

  Everything added here is made up. The road names, coordinates, traffic
  numbers and accidents do not describe real places or real events.

  Safe to run many times: each row is added only if it is not there yet.
  This script never updates or deletes anything.
*/

USE TrafficManagementDB;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;   -- if any step fails, undo the whole script

BEGIN TRANSACTION;

DECLARE @City nvarchar(100) = N'Ghaziabad';
DECLARE @MediumRoad nvarchar(100) = N'DEMO - Market Road';
DECLARE @LowRoad nvarchar(100) = N'DEMO - Garden Road';

/* 1. Roads (coordinates are placeholders, not real road geometry) */

INSERT INTO dbo.Roads
    (RoadName, City, RoadType, LengthKm, NumberOfLanes, SpeedLimit, IsActive,
     StartLatitude, StartLongitude, EndLatitude, EndLongitude)
SELECT v.RoadName, @City, v.RoadType, v.LengthKm, v.NumberOfLanes, v.SpeedLimit, 1,
       v.StartLat, v.StartLng, v.EndLat, v.EndLng
FROM (VALUES
    (@MediumRoad, N'Urban Road',       1.5, 2, 50.0, 28.6780, 77.4520, 28.6810, 77.4670),
    (@LowRoad,    N'Residential Road', 1.4, 2, 40.0, 28.6620, 77.4560, 28.6650, 77.4700)
) AS v (RoadName, RoadType, LengthKm, NumberOfLanes, SpeedLimit,
        StartLat, StartLng, EndLat, EndLng)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Roads r
    WHERE r.RoadName = v.RoadName AND r.City = @City);

DECLARE @MediumId int =
    (SELECT MIN(Id) FROM dbo.Roads WHERE RoadName = @MediumRoad AND City = @City);
DECLARE @LowId int =
    (SELECT MIN(Id) FROM dbo.Roads WHERE RoadName = @LowRoad AND City = @City);

/* 2. Traffic: Medium congestion = +20 points, Low congestion = 0 points */

INSERT INTO dbo.TrafficDataRecords
    (RoadId, VehicleCount, AverageSpeed, CongestionLevel, RecordedAt)
SELECT v.RoadId, v.VehicleCount, v.AverageSpeed, v.CongestionLevel, v.RecordedAt
FROM (VALUES
    (@MediumId, 650, 32.0, N'Medium', CAST('2026-12-13T17:00:00' AS datetime2)),
    (@LowId,    120, 34.0, N'Low',    CAST('2026-12-13T17:00:00' AS datetime2))
) AS v (RoadId, VehicleCount, AverageSpeed, CongestionLevel, RecordedAt)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.TrafficDataRecords t
    WHERE t.RoadId = v.RoadId AND t.RecordedAt = v.RecordedAt);

/* 3. Accidents: +10 points each. None is "High" severity (that adds +20). */

INSERT INTO dbo.Accidents
    (RoadId, AccidentDateTime, Severity, WeatherCondition, LightCondition,
     Description, VehiclesInvolved)
SELECT v.RoadId, v.HappenedAt, v.Severity, v.Weather, v.Light, v.Description, v.Vehicles
FROM (VALUES
    (@MediumId, CAST('2026-12-05T18:30:00' AS datetime2), N'Medium', N'Clear', N'Night',
        N'DEMO DATA - sample two-vehicle collision', 2),
    (@MediumId, CAST('2026-12-09T09:15:00' AS datetime2), N'Low', N'Clear', N'Daylight',
        N'DEMO DATA - sample minor collision', 2),
    (@LowId,    CAST('2026-12-07T14:00:00' AS datetime2), N'Low', N'Clear', N'Daylight',
        N'DEMO DATA - sample minor single-vehicle incident', 1)
) AS v (RoadId, HappenedAt, Severity, Weather, Light, Description, Vehicles)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Accidents a
    WHERE a.RoadId = v.RoadId
      AND a.AccidentDateTime = v.HappenedAt
      AND a.Description = v.Description);

COMMIT TRANSACTION;

/* 4. Show the result. Expected: Market Road 1 and 2, Garden Road 1 and 1. */

SELECT r.Id,
       LEFT(r.RoadName, 25) AS RoadName,
       (SELECT COUNT(*) FROM dbo.TrafficDataRecords t WHERE t.RoadId = r.Id) AS TrafficRows,
       (SELECT COUNT(*) FROM dbo.Accidents a WHERE a.RoadId = r.Id) AS AccidentRows
FROM dbo.Roads r
ORDER BY r.Id;
GO
