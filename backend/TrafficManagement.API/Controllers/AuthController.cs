using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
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

        // From the authenticator app, when the second step is on
        [MaxLength(6)]
        public string? Code { get; set; }
    }

    public class PasswordChange
    {
        [Required, MaxLength(200)]
        public string Password { get; set; } = string.Empty;

        [Required, MaxLength(200)]
        public string NewPassword { get; set; } = string.Empty;
    }

    public class SecondStepChange
    {
        [Required, MaxLength(200)]
        public string Password { get; set; } = string.Empty;

        [Required, MaxLength(6)]
        public string Code { get; set; } = string.Empty;

        // Only when turning the second step on
        [MaxLength(32)]
        public string? Key { get; set; }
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

            if (user.TwoFactorKey != null)
            {
                // The password is right, but nobody is logged in yet
                if (string.IsNullOrEmpty(request.Code))
                    return Ok(new { NeedsCode = true });

                if (_guard.IsCodePaused(username))
                    return StatusCode(StatusCodes.Status429TooManyRequests);

                if (!await UseCode(user, request.Code))
                    return Unauthorized("Wrong code.");
            }

            return await StartLogin(user);
        }

        // Accepts each code only once
        private async Task<bool> UseCode(AppUser user, string code)
        {
            var step = SecondStep.Check(user.TwoFactorKey!, code, DateTimeOffset.UtcNow);
            var accepted = step != null && await _context.Users
                .Where(u => u.Id == user.Id && u.TwoFactorLastStep < step)
                .ExecuteUpdateAsync(set => set.SetProperty(u => u.TwoFactorLastStep, step.Value)) == 1;

            if (!accepted) _guard.AddCodeFailure(user.Username);
            return accepted;
        }

        private async Task<IActionResult> StartLogin(AppUser user)
        {
            await LoginSession.StartAsync(HttpContext, user);

            return Ok(new { user.Username, user.Role, SecondStep = user.TwoFactorKey != null });
        }

        // The logged-in account, but only when its password is typed again. A person who
        // finds an open browser must not be able to take over the account.
        private async Task<(AppUser? User, IActionResult? Problem)> ConfirmPassword(string password)
        {
            var username = User.Identity!.Name!;
            if (_guard.IsPaused(username))
                return (null, StatusCode(StatusCodes.Status429TooManyRequests));

            var user = await _context.Users.FirstAsync(u => u.Username == username);
            if (_hasher.VerifyHashedPassword(user, user.PasswordHash, password) ==
                PasswordVerificationResult.Failed)
            {
                _guard.AddFailure(username);
                return (null, BadRequest("The current password is wrong."));
            }

            return (user, null);
        }

        // POST: api/auth/password
        // Every other login of this account stops working.
        [HttpPost("password")]
        [EnableRateLimiting("login")]
        public async Task<IActionResult> ChangePassword(PasswordChange change)
        {
            var (user, problem) = await ConfirmPassword(change.Password);
            if (user == null) return problem!;

            if (change.NewPassword == change.Password)
                return BadRequest("The new password must be different from the current one.");

            if (RegisterRequest.FindPasswordProblem(change.NewPassword, user.Username) is { } weak)
                return BadRequest(weak);

            user.PasswordHash = _hasher.HashPassword(user, change.NewPassword);
            await _context.SaveChangesAsync();
            return await StartLogin(user);
        }

        // POST: api/auth/second-step/key
        // A new key for the authenticator app. Nothing changes until a code proves
        // that the app has the key.
        [HttpPost("second-step/key")]
        [Authorize(Roles = AppRoles.Admin)]
        public IActionResult CreateSecondStepKey() => Ok(new { Key = SecondStep.CreateKey() });

        // POST: api/auth/second-step
        [HttpPost("second-step")]
        [Authorize(Roles = AppRoles.Admin)]
        [EnableRateLimiting("login")]
        public async Task<IActionResult> TurnOnSecondStep(SecondStepChange change)
        {
            var (user, problem) = await ConfirmPassword(change.Password);
            if (user == null) return problem!;

            if (user.TwoFactorKey != null) return BadRequest("The second step is already on.");
            if (!SecondStep.IsKey(change.Key)) return BadRequest("Start again to get a new key.");

            var step = SecondStep.Check(change.Key!, change.Code, DateTimeOffset.UtcNow);
            if (step == null)
                return BadRequest("Wrong code. Check that the time on your phone is set automatically.");

            user.TwoFactorKey = change.Key;
            user.TwoFactorLastStep = step.Value;
            await _context.SaveChangesAsync();
            return await StartLogin(user);
        }

        // DELETE: api/auth/second-step
        [HttpDelete("second-step")]
        [Authorize(Roles = AppRoles.Admin)]
        [EnableRateLimiting("login")]
        public async Task<IActionResult> TurnOffSecondStep(SecondStepChange change)
        {
            var (user, problem) = await ConfirmPassword(change.Password);
            if (user == null) return problem!;

            if (user.TwoFactorKey == null) return BadRequest("The second step is already off.");
            if (_guard.IsCodePaused(user.Username))
                return StatusCode(StatusCodes.Status429TooManyRequests);
            if (!await UseCode(user, change.Code)) return BadRequest("Wrong code.");

            user.TwoFactorKey = null;
            await _context.SaveChangesAsync();
            return await StartLogin(user);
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
        public async Task<IActionResult> Me()
        {
            var username = User.Identity?.Name;
            return Ok(new
            {
                Username = username,
                Role = User.FindFirstValue(ClaimTypes.Role),
                SecondStep = await _context.Users
                    .AnyAsync(u => u.Username == username && u.TwoFactorKey != null)
            });
        }
    }
}
