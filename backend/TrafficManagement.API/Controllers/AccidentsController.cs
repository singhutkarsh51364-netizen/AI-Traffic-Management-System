
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Models;

namespace TrafficManagement.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AccidentsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public AccidentsController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/Accidents
        [HttpGet]
        public async Task<IActionResult> GetAccidents()
        {
            var accidents = await _context.Accidents
                .Include(a => a.Road)
                .ToListAsync();

            return Ok(accidents);
        }

        // GET: api/Accidents/1
        [HttpGet("{id}")]
        public async Task<IActionResult> GetAccident(int id)
        {
            var accident = await _context.Accidents
                .Include(a => a.Road)
                .FirstOrDefaultAsync(a => a.Id == id);

            if (accident == null)
                return NotFound("Accident not found.");

            return Ok(accident);
        }

        // POST: api/Accidents
        [HttpPost]
        [Authorize(Roles = AppRoles.Admin)]
        public async Task<IActionResult> AddAccident(Accident accident)
        {
            var roadExists = await _context.Roads
                .AnyAsync(r => r.Id == accident.RoadId);

            if (!roadExists)
                return BadRequest("Road does not exist.");

            _context.Accidents.Add(accident);
            await _context.SaveChangesAsync();

            return CreatedAtAction(
                nameof(GetAccident),
                new { id = accident.Id },
                accident
            );
        }
    }
}
