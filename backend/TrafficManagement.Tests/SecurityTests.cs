using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using TrafficManagement.API.Controllers;
using TrafficManagement.API.Models;
using TrafficManagement.API.Services;

namespace TrafficManagement.Tests;

public class SecurityTests
{
    // Anything new needs the Admin role, unless it is added here on purpose.
    private static readonly string[] OpenToGuests =
    [
        "AccidentPlaces.GetApproved", "Auth.Login", "Auth.Logout", "Auth.Register",
        "Health.Get", "RoadRisk.GetRoadRisk"
    ];
    private static readonly string[] OpenToUsers =
        ["AccidentPlaces.Report", "Auth.ChangePassword", "Auth.Me", "WeatherForecast.Get"];

    [Fact]
    public void Every_other_action_needs_the_Admin()
    {
        var guests = new List<string>();
        var users = new List<string>();
        foreach (var controller in typeof(AuthController).Assembly.GetTypes()
                     .Where(type => type.IsSubclassOf(typeof(ControllerBase))))
        {
            foreach (var action in controller.GetMethods()
                         .Where(m => m.GetCustomAttributes<HttpMethodAttribute>().Any()))
            {
                var name = $"{controller.Name.Replace("Controller", "")}.{action.Name}";
                var rules = action.GetCustomAttributes<AuthorizeAttribute>()
                    .Concat(controller.GetCustomAttributes<AuthorizeAttribute>());
                if (action.GetCustomAttribute<AllowAnonymousAttribute>() != null ||
                    controller.GetCustomAttribute<AllowAnonymousAttribute>() != null) guests.Add(name);
                else if (rules.All(rule => rule.Roles != AppRoles.Admin)) users.Add(name);
            }
        }

        Assert.Equal(OpenToGuests, guests.Order());
        Assert.Equal(OpenToUsers, users.Order());
    }

    // The published test values of RFC 6238, with the last 6 of their 8 digits
    [Theory]
    [InlineData(59, "287082")]
    [InlineData(1111111109, "081804")]
    [InlineData(1234567890, "005924")]
    [InlineData(20000000000, "353130")]
    public void Codes_match_the_standard(long seconds, string code) =>
        Assert.Equal(code, SecondStep.GetCode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", seconds / 30));

    [Fact]
    public void Only_a_fresh_code_is_accepted()
    {
        var key = SecondStep.CreateKey();
        var now = DateTimeOffset.FromUnixTimeSeconds(1_800_000_000);
        var step = now.ToUnixTimeSeconds() / 30;

        Assert.True(SecondStep.IsKey(key));
        Assert.Equal(step, SecondStep.Check(key, SecondStep.GetCode(key, step), now));
        Assert.Null(SecondStep.Check(key, SecondStep.GetCode(key, step), now.AddMinutes(5)));
        Assert.Null(SecondStep.Check(key, "", now));
        Assert.Null(SecondStep.Check(key, null, now));
    }

    [Fact]
    public void Old_logins_stop_after_a_change_to_the_account()
    {
        var user = new AppUser { Username = "ravi", PasswordHash = "a", Role = AppRoles.User };
        var before = LoginSession.GetStamp(user);

        user.PasswordHash = "b";
        var afterPassword = LoginSession.GetStamp(user);
        user.TwoFactorKey = SecondStep.CreateKey();
        var afterSecondStep = LoginSession.GetStamp(user);
        user.Role = AppRoles.Admin;

        Assert.Equal(4, new[] { before, afterPassword, afterSecondStep, LoginSession.GetStamp(user) }
            .Distinct().Count());
    }

    [Fact]
    public void Codes_have_a_lower_limit_than_passwords()
    {
        using var guard = new LoginGuard();
        for (var i = 0; i < LoginGuard.MaximumCodeFailures; i++)
            guard.AddCodeFailure("ravi");

        Assert.True(guard.IsCodePaused("ravi"));
        Assert.False(guard.IsPaused("ravi"));
    }
}
