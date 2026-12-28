using System.ComponentModel.DataAnnotations;
using TrafficManagement.API.Models;

namespace TrafficManagement.Tests;

public class AccidentPlaceTests
{
    private static AccidentReportInput Report(
        string name = "Hapur Chungi", double? latitude = 28.67414, DateTime? date = null) => new()
    {
        Name = name, Latitude = latitude, Longitude = 77.45536,
        Date = date ?? DateTime.UtcNow
    };

    private static bool IsValid(object input) => Validator.TryValidateObject(
        input, new ValidationContext(input), null, validateAllProperties: true);

    [Fact]
    public void A_report_needs_a_name_a_place_in_India_and_a_past_date()
    {
        Assert.True(IsValid(Report()));
        Assert.False(IsValid(Report(name: "ab")));
        Assert.False(IsValid(Report(latitude: null)));
        Assert.False(IsValid(Report(latitude: 51.5)));
        Assert.False(IsValid(Report(date: DateTime.UtcNow.AddDays(3))));
    }

    [Fact]
    public void A_new_report_waits_for_the_Admin_and_has_no_official_source()
    {
        var place = Report().ToPlace("ravi");

        Assert.False(place.IsApproved);
        Assert.Equal(PlaceKinds.UserReport, place.Kind);
        Assert.Null(place.SourceName);
        Assert.Equal("28.67414,77.45536", place.Path);
        Assert.Equal("ravi", place.SubmittedBy);
    }

    [Theory]
    [InlineData("Kind")]
    [InlineData("IsApproved")]
    [InlineData("SourceName")]
    public void A_visitor_cannot_choose(string property) =>
        Assert.DoesNotContain(
            typeof(AccidentReportInput).GetProperties(), p => p.Name == property);
}
