
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Models;

namespace TrafficManagement.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    // Anyone can create a User account, so raw records are for the Admin only
    [Authorize(Roles = AppRoles.Admin)]
    public class TrafficDataController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TrafficDataController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/TrafficData
        [HttpGet]
        public async Task<IActionResult> GetTrafficData()
        {
            var trafficData = await _context.TrafficDataRecords
                .Include(t => t.Road)
                .ToListAsync();

            return Ok(trafficData);
        }

        // POST: api/TrafficData
        [HttpPost]
        public async Task<IActionResult> AddTrafficData(TrafficInput input)
        {
            var roadExists = await _context.Roads
                .AnyAsync(r => r.Id == input.RoadId);

            if (!roadExists)
            {
                return BadRequest("Road does not exist.");
            }

            var trafficData = new TrafficData
            {
                RoadId = input.RoadId,
                VehicleCount = input.VehicleCount,
                AverageSpeed = input.AverageSpeed,
                CongestionLevel = input.CongestionLevel,
                RecordedAt = input.RecordedAt
            };

            _context.TrafficDataRecords.Add(trafficData);

            await _context.SaveChangesAsync();

            return Ok(trafficData);
        }

        // DELETE: api/TrafficData/1
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var record = await _context.TrafficDataRecords.FindAsync(id);

            if (record == null)
                return NotFound("Record not found.");

            _context.TrafficDataRecords.Remove(record);
            await _context.SaveChangesAsync();

            return NoContent();
        }
    }
}
