using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Services;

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

        // Guests can read this, so that visitors can plan a trip
        [HttpGet]
        [AllowAnonymous]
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

                var risk = RiskScorer.Calculate(
                    road.SpeedLimit, latestTraffic, roadAccidents);

                bool hasCoordinates =
                    road.StartLatitude.HasValue &&
                    road.StartLongitude.HasValue &&
                    road.EndLatitude.HasValue &&
                    road.EndLongitude.HasValue;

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
                    RiskScore = risk.Score,
                    RiskLevel = risk.Level,
                    AccidentCount = roadAccidents.Count,
                    VehicleCount = latestTraffic?.VehicleCount,
                    AverageSpeed = latestTraffic?.AverageSpeed,
                    CongestionLevel = latestTraffic?.CongestionLevel,
                    TrafficRecordedAt = latestTraffic?.RecordedAt,
                    Reasons = risk.Reasons
                };
            }).ToList();

            return Ok(results);
        }
    }
}