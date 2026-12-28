/*
  For the online copy only: takes the made-up DEMO roads off the map. Nothing is
  deleted. The Admin can show a road again on the Roads page.
*/
SET NOCOUNT ON;
UPDATE dbo.Roads SET IsActive = 0 WHERE RoadName LIKE N'DEMO - %' AND IsActive = 1;
GO
