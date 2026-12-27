using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Models;

namespace TrafficManagement.API.Services
{
    // Creates the two starting logins from the "SeedLogins" settings.
    // An existing login is never changed. Keep the passwords out of Git: use
    // appsettings.Development.json or environment variables.
    public static class LoginSeeder
    {
        public static async Task SeedAsync(WebApplication app)
        {
            using var scope = app.Services.CreateScope();
            var context = scope.ServiceProvider
                .GetRequiredService<ApplicationDbContext>();
            var hasher = scope.ServiceProvider
                .GetRequiredService<IPasswordHasher<AppUser>>();

            try
            {
                foreach (var role in new[] { AppRoles.Admin, AppRoles.User })
                {
                    var settings = app.Configuration.GetSection($"SeedLogins:{role}");
                    var username = settings["Username"]?.Trim();
                    var password = settings["Password"];

                    if (string.IsNullOrEmpty(username) ||
                        string.IsNullOrEmpty(password) ||
                        await context.Users.AnyAsync(u => u.Username == username))
                    {
                        continue;
                    }

                    var user = new AppUser { Username = username, Role = role };
                    user.PasswordHash = hasher.HashPassword(user, password);
                    context.Users.Add(user);
                    await context.SaveChangesAsync();

                    app.Logger.LogInformation("Created the {Role} login", role);
                }
            }
            catch (Exception ex)
            {
                app.Logger.LogError(ex,
                    "Could not check the logins. Is SQL Server running, and has " +
                    "'dotnet ef database update' been run?");
            }
        }
    }
}
