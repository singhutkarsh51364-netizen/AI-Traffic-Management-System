
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Models;

namespace TrafficManagement.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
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
        [Authorize(Roles = AppRoles.Admin)]
        public async Task<IActionResult> AddTrafficData(TrafficData trafficData)
        {
            var roadExists = await _context.Roads
                .AnyAsync(r => r.Id == trafficData.RoadId);

            if (!roadExists)
            {
                return BadRequest("Road does not exist.");
            }

            _context.TrafficDataRecords.Add(trafficData);

            await _context.SaveChangesAsync();

            return Ok(trafficData);
        }
    }
}
