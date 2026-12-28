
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
    public class RoadsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public RoadsController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/Roads
        [HttpGet]
        public async Task<IActionResult> GetRoads()
        {
            var roads = await _context.Roads.ToListAsync();
            return Ok(roads);
        }

        // GET: api/Roads/1
        [HttpGet("{id}")]
        public async Task<IActionResult> GetRoad(int id)
        {
            var road = await _context.Roads.FindAsync(id);

            if (road == null)
                return NotFound("Road not found.");

            return Ok(road);
        }

        // POST: api/Roads
        [HttpPost]
        public async Task<IActionResult> AddRoad(RoadInput input)
        {
            var road = new Road();
            input.CopyTo(road);

            _context.Roads.Add(road);
            await _context.SaveChangesAsync();

            return CreatedAtAction(
                nameof(GetRoad),
                new { id = road.Id },
                road
            );
        }

        // PUT: api/Roads/1
        // To hide a road, set isActive to false. Its records are kept.
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateRoad(int id, RoadInput input)
        {
            var road = await _context.Roads.FindAsync(id);

            if (road == null)
                return NotFound("Road not found.");

            input.CopyTo(road);
            await _context.SaveChangesAsync();

            return Ok(road);
        }
    }
}
