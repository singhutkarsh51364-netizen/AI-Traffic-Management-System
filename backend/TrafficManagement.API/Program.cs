
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TrafficManagement.API.Data;
using TrafficManagement.API.Middleware;
using TrafficManagement.API.Models;
using TrafficManagement.API.Services;

var builder = WebApplication.CreateBuilder(args);

// Register controllers
builder.Services.AddControllers();

// Register Python ML service
builder.Services.AddHttpClient<AccidentPredictionService>(client =>
{
    client.BaseAddress = new Uri("http://127.0.0.1:8000/");
});

// Register SQL Server database connection
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection"),
        // Try again when a cloud database is waking up or briefly unavailable
        sql => sql.EnableRetryOnFailure()
    )
);

// Shared hosting has a private folder next to the app. Keep the keys that protect
// login cookies there, so that a restart does not log everyone out.
var privateFolder = Path.Combine(builder.Environment.ContentRootPath, "..", "private");
if (Directory.Exists(privateFolder))
{
    builder.Services.AddDataProtection()
        .SetApplicationName("TrafficManagement")
        .PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(privateFolder, "keys")));
}

// Login: the browser keeps a cookie that JavaScript cannot read
builder.Services.AddSingleton<LoginGuard>();
builder.Services.AddSingleton<IPasswordHasher<AppUser>, PasswordHasher<AppUser>>();
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        // Online, the __Host- prefix makes the browser refuse a login cookie that
        // another site on the same shared address (such as runasp.net) tries to set
        options.Cookie.Name = builder.Environment.IsDevelopment()
            ? "TrafficManagement.Login"
            : "__Host-TrafficManagement.Login";
        options.Cookie.Path = "/";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Strict;
        // Online, never send the login cookie over a connection without HTTPS
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);

        options.Events.OnValidatePrincipal = LoginSession.ValidateAsync;

        // This is an API, so send an error code instead of a login page
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

// Every endpoint needs a login unless it is marked [AllowAnonymous]
builder.Services.AddAuthorization(options =>
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build());

// Limits per address, so that one visitor cannot guess passwords, create many
// accounts or overload the site
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(
        context => LimitPerAddress(context, 300, TimeSpan.FromMinutes(1)));
    options.AddPolicy("login",
        context => LimitPerAddress(context, 10, TimeSpan.FromMinutes(1)));
    options.AddPolicy("register",
        context => LimitPerAddress(context, 10, TimeSpan.FromHours(1)));
    options.AddPolicy("report",
        context => LimitPerAddress(context, 10, TimeSpan.FromHours(1)));

    static RateLimitPartition<string> LimitPerAddress(
        HttpContext context, int requests, TimeSpan window) =>
        RateLimitPartition.GetFixedWindowLimiter(
            LoginGuard.GetAddressKey(context.Connection.RemoteIpAddress),
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = requests,
                Window = window
            });
});

// Add API documentation
builder.Services.AddOpenApi();

var app = builder.Build();

// Configure HTTP request pipeline
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
}

app.UseSecurityChecks();

if (!app.Environment.IsDevelopment())
{
    // After one HTTPS visit, the browser uses only HTTPS for this site
    app.UseHsts();
}

app.UseHttpsRedirection();

// When published, the React app is served from the wwwroot folder
app.UseStaticFiles();

app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapFallback("/api/{**path}", () => Results.NotFound()).AllowAnonymous();
app.MapFallbackToFile("index.html").AllowAnonymous();

await LoginSeeder.SeedAsync(app);

app.Run();
