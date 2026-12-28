using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Models;

namespace TrafficManagement.API.Services
{
    // Ties a login cookie to the account as it is now. After a new password, a new
    // second step, another role or a deleted account, every older login stops working.
    public static class LoginSession
    {
        private const string StampClaim = "stamp";
        private static readonly TimeSpan AdminLimit = TimeSpan.FromHours(2);

        public static string GetStamp(AppUser user) => Convert.ToHexString(SHA256.HashData(
            Encoding.UTF8.GetBytes($"{user.PasswordHash}|{user.TwoFactorKey}|{user.Role}")), 0, 16);

        public static Task StartAsync(HttpContext context, AppUser user)
        {
            var identity = new ClaimsIdentity(
                [
                    new Claim(ClaimTypes.Name, user.Username),
                    new Claim(ClaimTypes.Role, user.Role),
                    new Claim(StampClaim, GetStamp(user))
                ],
                CookieAuthenticationDefaults.AuthenticationScheme);

            var properties = new AuthenticationProperties();
            if (user.Role == AppRoles.Admin)
            {
                properties.ExpiresUtc = DateTimeOffset.UtcNow + AdminLimit;
                properties.AllowRefresh = false;
            }

            return context.SignInAsync(new ClaimsPrincipal(identity), properties);
        }

        // Runs on every request that carries a login cookie
        public static async Task ValidateAsync(CookieValidatePrincipalContext context)
        {
            var username = context.Principal?.Identity?.Name;
            var user = await context.HttpContext.RequestServices
                .GetRequiredService<ApplicationDbContext>().Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.Username == username);

            if (user == null || context.Principal!.FindFirstValue(StampClaim) != GetStamp(user))
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync();
            }
        }
    }
}
