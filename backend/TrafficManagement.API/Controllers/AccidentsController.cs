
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
        public async Task<IActionResult> AddAccident(AccidentInput input)
        {
            var roadExists = await _context.Roads
                .AnyAsync(r => r.Id == input.RoadId);

            if (!roadExists)
                return BadRequest("Road does not exist.");

            var accident = new Accident
            {
                RoadId = input.RoadId,
                AccidentDateTime = input.AccidentDateTime!.Value,
                Severity = input.Severity,
                WeatherCondition = input.WeatherCondition.Trim(),
                LightCondition = input.LightCondition.Trim(),
                Description = string.IsNullOrWhiteSpace(input.Description)
                    ? null
                    : input.Description.Trim(),
                VehiclesInvolved = input.VehiclesInvolved
            };

            _context.Accidents.Add(accident);
            await _context.SaveChangesAsync();

            return CreatedAtAction(
                nameof(GetAccident),
                new { id = accident.Id },
                accident
            );
        }

        // DELETE: api/Accidents/1
        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var record = await _context.Accidents.FindAsync(id);

            if (record == null)
                return NotFound("Record not found.");

            _context.Accidents.Remove(record);
            await _context.SaveChangesAsync();

            return NoContent();
        }
    }
}
