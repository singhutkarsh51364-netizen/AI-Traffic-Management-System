using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;

namespace TrafficManagement.API.Controllers
{
    [Route("api/road-risk")]
    [ApiController]
    public class RoadRiskController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public RoadRiskController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetRoadRisk()
        {
            var roads = await _context.Roads
                .AsNoTracking()
                .Where(r => r.IsActive)
                .ToListAsync();

            var traffic = await _context.TrafficDataRecords
                .AsNoTracking()
                .ToListAsync();

            var accidents = await _context.Accidents
                .AsNoTracking()
                .ToListAsync();

            var results = roads.Select(road =>
            {
                var latestTraffic = traffic
                    .Where(t => t.RoadId == road.Id)
                    .OrderByDescending(t => t.RecordedAt)
                    .ThenByDescending(t => t.Id)
                    .FirstOrDefault();

                var roadAccidents = accidents
                    .Where(a => a.RoadId == road.Id)
                    .ToList();

                int score = 0;
                var reasons = new List<string>();

                if (latestTraffic != null)
                {
                    string congestion =
                        latestTraffic.CongestionLevel?.Trim()
                        .ToLowerInvariant() ?? "";

                    if (congestion == "high")
                    {
                        score += 40;
                        reasons.Add("High traffic congestion");
                    }
                    else if (congestion == "medium" ||
                             congestion == "moderate")
                    {
                        score += 20;
                        reasons.Add("Moderate traffic congestion");
                    }
                    else if (congestion == "low")
                    {
                        reasons.Add("Low traffic congestion");
                    }
                }
                else
                {
                    reasons.Add("No traffic record available");
                }

                int accidentPoints =
                    Math.Min(roadAccidents.Count * 10, 30);

                score += accidentPoints;

                if (roadAccidents.Count > 0)
                {
                    reasons.Add(
                        $"{roadAccidents.Count} recorded accident(s)");
                }

                bool hasHighSeverity = roadAccidents.Any(a =>
                    string.Equals(
                        a.Severity?.Trim(),
                        "High",
                        StringComparison.OrdinalIgnoreCase));

                if (hasHighSeverity)
                {
                    score += 20;
                    reasons.Add("High-severity accident recorded");
                }

                if (latestTraffic != null &&
                    road.SpeedLimit.HasValue &&
                    road.SpeedLimit.Value > 0 &&
                    latestTraffic.AverageSpeed > road.SpeedLimit.Value)
                {
                    score += 10;
                    reasons.Add("Average speed above speed limit");
                }

                bool hasCoordinates =
                    road.StartLatitude.HasValue &&
                    road.StartLongitude.HasValue &&
                    road.EndLatitude.HasValue &&
                    road.EndLongitude.HasValue;

                string riskLevel = latestTraffic == null &&
                                   roadAccidents.Count == 0
                    ? "Unknown"
                    : score >= 60
                        ? "High"
                        : score >= 30
                            ? "Medium"
                            : "Low";

                return new
                {
                    road.Id,
                    road.RoadName,
                    road.City,
                    road.RoadType,
                    road.LengthKm,
                    road.NumberOfLanes,
                    road.SpeedLimit,
                    road.StartLatitude,
                    road.StartLongitude,
                    road.EndLatitude,
                    road.EndLongitude,
                    HasCoordinates = hasCoordinates,
                    RiskScore = riskLevel == "Unknown"
                        ? (int?)null : score,
                    RiskLevel = riskLevel,
                    AccidentCount = roadAccidents.Count,
                    VehicleCount = latestTraffic?.VehicleCount,
                    AverageSpeed = latestTraffic?.AverageSpeed,
                    CongestionLevel = latestTraffic?.CongestionLevel,
                    TrafficRecordedAt = latestTraffic?.RecordedAt,
                    Reasons = reasons
                };
            }).ToList();

            return Ok(results);
        }
    }
}