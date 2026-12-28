/*
  REAL PLACES in Ghaziabad that the traffic police marked as accident-prone, as
  reported in the news. The reports do not say how many accidents happened at each
  place, so nothing here has a count or a score.

  Positions were found with OpenStreetMap (c OpenStreetMap contributors, ODbL).
  Places whose position could not be found with confidence are left out:
    7 police black spots: Milak Chakarpur and Rewri-Rewra (Eastern Peripheral).
    PWD list: Patel Nagar, Nirikshan Bhawan, Collectorate, Govindpuram, IMT College,
    Dudheshwarnath Temple, Samteram Road, Railway Station, Gandhinagar, Tehsil,
    Bhatia Mod, and 6 places that the report does not name.

  Safe to run many times. It never updates or deletes anything.
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRANSACTION;

DECLARE @PoliceSource nvarchar(200) = N'Ghaziabad Traffic Police list, reported by Amar Ujala';
DECLARE @PoliceUrl nvarchar(500) = N'https://www.amarujala.com/delhi-ncr/ghaziabad/special-vigilance-will-be-maintained-at-seven-black-spots-to-prevent-accidents-during-fog-ghaziabad-news-c-30-gbd1036-1039575-2026-12-12';
DECLARE @PoliceText nvarchar(500) = N'One of seven black spots marked from accidents in the last five years.';
DECLARE @PwdSource nvarchar(200) = N'Traffic police list given to PWD, reported by Amar Ujala';
DECLARE @PwdUrl nvarchar(500) = N'https://www.amarujala.com/delhi-ncr/ghaziabad/23-accident-prone-areas-remain-unfixed-even-after-six-months-shahibabad-news-c-30-gbd1036-1030003-2026-11-27';
DECLARE @PwdText nvarchar(500) = N'On a list of 23 accident-prone places marked in June 2026.';

DECLARE @Places TABLE (Name nvarchar(100), Path nvarchar(2000), IsPolice bit, Note nvarchar(200));
INSERT INTO @Places VALUES
    (N'Hindon Elevated Road',
     N'28.63274,77.33635;28.63420,77.33888;28.64391,77.34729;28.64558,77.34958;28.66418,77.39410;28.66594,77.39737;28.66764,77.39916;28.67222,77.40079;28.67625,77.40109;28.67960,77.40324;28.68098,77.40366;28.68331,77.40306;28.68500,77.40108',
     1, N' The report names the whole road, not an exact place on it.'),
    (N'Delhi-Meerut Expressway near Gaur Green', N'28.63239,77.34204', 1, N''),
    (N'Delhi-Meerut Expressway near Hawa Hawai restaurant', N'28.73410,77.55870', 1, N''),
    (N'Delhi-Meerut Expressway, Kushaliya exit', N'28.70589,77.52489', 1, N''),
    (N'Eastern Peripheral Expressway near Duhai', N'28.73230,77.48030', 1, N''),
    (N'Hapur Chungi', N'28.67414,77.45536', 0, N''),
    (N'Chaudhary Mod crossing', N'28.65322,77.43735', 0, N''),
    (N'Navyug Market crossing', N'28.66872,77.42890', 0, N''),
    (N'Old Bus Stand', N'28.66980,77.43138', 0, N''),
    (N'Thakurdwara cut', N'28.66560,77.42275', 0, N''),
    (N'Rakesh Marg cut', N'28.65000,77.44180', 0, N'');

INSERT INTO dbo.AccidentPlaces
    (Name, Kind, Path, IsApproximate, Details, SourceName, SourceUrl, [Date], IsApproved, CreatedAt)
SELECT p.Name, N'BlackSpot', p.Path, 1,
       CASE WHEN p.IsPolice = 1 THEN @PoliceText ELSE @PwdText END + p.Note,
       CASE WHEN p.IsPolice = 1 THEN @PoliceSource ELSE @PwdSource END,
       CASE WHEN p.IsPolice = 1 THEN @PoliceUrl ELSE @PwdUrl END,
       CASE WHEN p.IsPolice = 1 THEN '2026-12-12T00:00:00' ELSE '2026-11-27T00:00:00' END,
       1, SYSUTCDATETIME()
FROM @Places p
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.AccidentPlaces a WHERE a.Name = p.Name AND a.Kind = N'BlackSpot');

COMMIT TRANSACTION;
GO
