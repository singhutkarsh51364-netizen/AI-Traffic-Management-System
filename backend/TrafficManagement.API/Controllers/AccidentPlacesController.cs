using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Models;

namespace TrafficManagement.API.Controllers
{
    [Route("api/accident-places")]
    [ApiController]
    public class AccidentPlacesController : ControllerBase
    {
        private const int MaximumWaiting = 10;

        private readonly ApplicationDbContext _context;

        public AccidentPlacesController(ApplicationDbContext context)
        {
            _context = context;
        }

        // Approved places for the map. It never says who sent a report.
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> GetApproved()
        {
            var places = await _context.AccidentPlaces
                .AsNoTracking()
                .Where(p => p.IsApproved)
                .OrderBy(p => p.Id)
                .Select(p => new
                {
                    p.Id,
                    p.Name,
                    p.Kind,
                    p.Path,
                    p.IsApproximate,
                    p.Details,
                    p.SourceName,
                    p.SourceUrl,
                    p.Date
                })
                .ToListAsync();

            return Ok(places);
        }

        // Every place, with the reports that wait for the Admin
        [HttpGet("all")]
        [Authorize(Roles = AppRoles.Admin)]
        public async Task<IActionResult> GetAll() =>
            Ok(await _context.AccidentPlaces
                .AsNoTracking()
                .OrderBy(p => p.IsApproved)
                .ThenByDescending(p => p.Id)
                .ToListAsync());

        // Any logged-in person can report an accident. It waits for the Admin.
        [HttpPost]
        [EnableRateLimiting("report")]
        public async Task<IActionResult> Report(AccidentReportInput input)
        {
            var username = User.Identity?.Name;
            var waiting = await _context.AccidentPlaces
                .CountAsync(p => !p.IsApproved && p.SubmittedBy == username);

            if (waiting >= MaximumWaiting)
                return BadRequest("Your earlier reports are still waiting for the Admin. Try again later.");

            _context.AccidentPlaces.Add(input.ToPlace(username));
            await _context.SaveChangesAsync();

            return NoContent();
        }

        [HttpPost("{id}/approve")]
        [Authorize(Roles = AppRoles.Admin)]
        public async Task<IActionResult> Approve(int id)
        {
            var place = await _context.AccidentPlaces.FindAsync(id);

            if (place == null)
                return NotFound("Report not found.");

            place.IsApproved = true;
            await _context.SaveChangesAsync();

            return NoContent();
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = AppRoles.Admin)]
        public async Task<IActionResult> Delete(int id)
        {
            var place = await _context.AccidentPlaces.FindAsync(id);

            if (place == null)
                return NotFound("Report not found.");

            _context.AccidentPlaces.Remove(place);
            await _context.SaveChangesAsync();

            return NoContent();
        }
    }
}
