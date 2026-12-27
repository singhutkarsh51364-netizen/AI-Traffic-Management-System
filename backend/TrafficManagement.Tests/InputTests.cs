using System.ComponentModel.DataAnnotations;
using TrafficManagement.API.Models;

namespace TrafficManagement.Tests;

public class InputTests
{
    private static bool IsValid(object input) => Validator.TryValidateObject(
        input, new ValidationContext(input), null, validateAllProperties: true);

    private static RoadInput Road(
        double? startLat = 28.66, double? startLng = 77.45,
        double? endLat = 28.67, double? endLng = 77.46) => new()
    {
        RoadName = "Test", City = "Test", RoadType = "Highway",
        LengthKm = 1, NumberOfLanes = 2,
        StartLatitude = startLat, StartLongitude = startLng,
        EndLatitude = endLat, EndLongitude = endLng
    };

    [Fact]
    public void Coordinates_must_be_complete_in_range_and_different()
    {
        Assert.True(IsValid(Road()));
        Assert.True(IsValid(Road(null, null, null, null)));
        Assert.False(IsValid(Road(startLat: null)));
        Assert.False(IsValid(Road(startLat: 91)));
        Assert.False(IsValid(Road(endLng: 181)));
        Assert.False(IsValid(Road(endLat: 28.66, endLng: 77.45)));
    }

    [Fact]
    public void Traffic_numbers_and_date_are_checked()
    {
        Assert.True(IsValid(new TrafficInput { VehicleCount = 5, AverageSpeed = 20 }));
        Assert.False(IsValid(new TrafficInput { VehicleCount = -1 }));
        Assert.False(IsValid(new TrafficInput { CongestionLevel = "Heavy" }));
        Assert.False(IsValid(new TrafficInput { RecordedAt = DateTime.UtcNow.AddDays(3) }));
    }

    [Fact]
    public void Accident_needs_a_date_and_a_known_severity()
    {
        AccidentInput Accident(DateTime? date, string severity) => new()
        {
            AccidentDateTime = date, Severity = severity,
            WeatherCondition = "Clear", LightCondition = "Night"
        };

        Assert.True(IsValid(Accident(DateTime.UtcNow, "Low")));
        Assert.False(IsValid(Accident(null, "Low")));
        Assert.False(IsValid(Accident(DateTime.UtcNow, "Fatal")));
    }
}
