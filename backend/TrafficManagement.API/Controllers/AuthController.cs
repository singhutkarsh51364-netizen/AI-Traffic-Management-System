using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Models;
using TrafficManagement.API.Services;

namespace TrafficManagement.API.Controllers
{
    public class LoginRequest
    {
        [Required, MaxLength(50)]
        public string Username { get; set; } = string.Empty;

        [Required, MaxLength(200)]
        public string Password { get; set; } = string.Empty;
    }

    [Route("api/auth")]
    [ApiController]
    [RequestSizeLimit(4096)]
    public class AuthController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IPasswordHasher<AppUser> _hasher;
        private readonly LoginGuard _guard;

        // Checked when the username does not exist, so that both cases take equally long
        private static readonly AppUser Nobody = new();
        private static readonly string NobodyHash =
            new PasswordHasher<AppUser>().HashPassword(Nobody, Guid.NewGuid().ToString());

        public AuthController(
            ApplicationDbContext context,
            IPasswordHasher<AppUser> hasher,
            LoginGuard guard)
        {
            _context = context;
            _hasher = hasher;
            _guard = guard;
        }

        // POST: api/auth/register
        // Anyone can create an account. It always gets the User role.
        [HttpPost("register")]
        [AllowAnonymous]
        [EnableRateLimiting("register")]
        public async Task<IActionResult> Register(RegisterRequest request)
        {
            const string taken = "This username is taken. Choose another one.";

            if (await _context.Users.AnyAsync(u => u.Username == request.Username))
                return Conflict(taken);

            var user = new AppUser { Username = request.Username, Role = AppRoles.User };
            user.PasswordHash = _hasher.HashPassword(user, request.Password);
            _context.Users.Add(user);

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException ex)
                when (ex.InnerException is SqlException { Number: 2601 or 2627 })
            {
                // Someone else took the name a moment ago
                return Conflict(taken);
            }

            return await StartLogin(user);
        }

        // POST: api/auth/login
        [HttpPost("login")]
        [AllowAnonymous]
        [EnableRateLimiting("login")]
        public async Task<IActionResult> Login(LoginRequest request)
        {
            var username = request.Username.Trim();
            if (_guard.IsPaused(username))
                return StatusCode(StatusCodes.Status429TooManyRequests);

            var user = await _context.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.Username == username);

            var check = _hasher.VerifyHashedPassword(
                user ?? Nobody, user?.PasswordHash ?? NobodyHash, request.Password);

            if (user == null || check == PasswordVerificationResult.Failed)
            {
                _guard.AddFailure(username);
                return Unauthorized("Wrong username or password.");
            }

            return await StartLogin(user);
        }

        private async Task<IActionResult> StartLogin(AppUser user)
        {
            var identity = new ClaimsIdentity(
                [
                    new Claim(ClaimTypes.Name, user.Username),
                    new Claim(ClaimTypes.Role, user.Role)
                ],
                CookieAuthenticationDefaults.AuthenticationScheme);

            await HttpContext.SignInAsync(new ClaimsPrincipal(identity));

            return Ok(new { user.Username, user.Role });
        }

        // POST: api/auth/logout
        [HttpPost("logout")]
        [AllowAnonymous]
        public async Task<IActionResult> Logout()
        {
            await HttpContext.SignOutAsync();
            return NoContent();
        }

        // GET: api/auth/me
        [HttpGet("me")]
        public IActionResult Me()
        {
            return Ok(new
            {
                Username = User.Identity?.Name,
                Role = User.FindFirstValue(ClaimTypes.Role)
            });
        }
    }
}
