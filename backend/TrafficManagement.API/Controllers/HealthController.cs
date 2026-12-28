using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;

namespace TrafficManagement.API.Controllers
{
    // Tells whether the app can use its database. When it cannot, it gives only an
    // error code: the full message could contain the server or login name.
    //   18456 = wrong login or password     4060 = wrong database name
    //   208 = tables are missing            53, 11001, -2 = server not reached
    [Route("api/health")]
    [ApiController]
    public class HealthController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public HealthController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> Get()
        {
            try
            {
                await _context.Users.AnyAsync();
                await _context.Roads.AnyAsync();
                await _context.AccidentPlaces.AnyAsync();
                return Ok(new { Database = "working" });
            }
            catch (Exception ex)
            {
                return StatusCode(StatusCodes.Status503ServiceUnavailable, new
                {
                    Database = "not working",
                    Code = GetCode(ex)
                });
            }
        }

        private static string GetCode(Exception exception)
        {
            var current = exception;
            while (true)
            {
                if (current is SqlException sql) return sql.Number.ToString();
                if (current.InnerException == null) return current.GetType().Name;
                current = current.InnerException;
            }
        }
    }
}
