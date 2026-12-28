using System.ComponentModel.DataAnnotations;
using System.Net;
using TrafficManagement.API.Models;
using TrafficManagement.API.Services;

namespace TrafficManagement.Tests;

public class AccountTests
{
    private static bool IsValid(string username, string password)
    {
        var request = new RegisterRequest { Username = username, Password = password };
        return Validator.TryValidateObject(
            request, new ValidationContext(request), null, validateAllProperties: true);
    }

    [Theory]
    [InlineData("ravi_21", "blue-kite-river", true)]
    [InlineData("ra", "blue-kite-river", false)]
    [InlineData("ravi kumar", "blue-kite-river", false)]
    [InlineData("<b>ravi</b>", "blue-kite-river", false)]
    [InlineData("Site_Admin", "blue-kite-river", false)]
    [InlineData("ravi_21", "short", false)]
    [InlineData("ravi_21", "Password123", false)]
    [InlineData("ravi_21", "aaaaaaaaaaaa", false)]
    [InlineData("ravi_21", "my-RAVI_21-pass", false)]
    public void New_accounts_need_a_plain_name_and_a_good_password(
        string username, string password, bool expected) =>
        Assert.Equal(expected, IsValid(username, password));

    [Fact]
    public void A_visitor_cannot_choose_a_role() =>
        Assert.DoesNotContain(typeof(RegisterRequest).GetProperties(), p => p.Name == "Role");

    [Fact]
    public void Too_many_wrong_passwords_pause_only_that_account()
    {
        using var guard = new LoginGuard();
        for (var i = 0; i < LoginGuard.MaximumFailures; i++)
        {
            Assert.False(guard.IsPaused("ravi"));
            guard.AddFailure("ravi");
        }

        Assert.True(guard.IsPaused("RAVI"));
        Assert.False(guard.IsPaused("asha"));
    }

    [Theory]
    [InlineData("2001:db8:1:2::1", "2001:db8:1:2:ffff::9", true)]
    [InlineData("2001:db8:1:2::1", "2001:db8:1:3::1", false)]
    [InlineData("203.0.113.5", "::ffff:203.0.113.5", true)]
    [InlineData("203.0.113.5", "203.0.113.6", false)]
    public void One_visitor_counts_as_one_address(string a, string b, bool same) =>
        Assert.Equal(same,
            LoginGuard.GetAddressKey(IPAddress.Parse(a)) ==
            LoginGuard.GetAddressKey(IPAddress.Parse(b)));
}
