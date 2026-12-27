using TrafficManagement.API.Models;
using TrafficManagement.API.Services;

namespace TrafficManagement.Tests;

public class RiskScorerTests
{
    private static TrafficData Traffic(string congestion, double speed = 30) =>
        new() { CongestionLevel = congestion, AverageSpeed = speed };

    private static List<Accident> Accidents(params string[] severities) =>
        severities.Select(severity => new Accident { Severity = severity }).ToList();

    [Fact]
    public void High_congestion_and_a_severe_accident_is_High()
    {
        var result = RiskScorer.Calculate(80, Traffic("High"), Accidents("High"));
        Assert.Equal((70, "High"), (result.Score, result.Level));
    }

    [Theory]
    [InlineData("Medium")]
    [InlineData("moderate")]
    [InlineData(" MEDIUM ")]
    public void Medium_congestion_and_two_accidents_is_Medium(string congestion)
    {
        var result = RiskScorer.Calculate(50, Traffic(congestion), Accidents("Medium", "Low"));
        Assert.Equal((40, "Medium"), (result.Score, result.Level));
    }

    [Fact]
    public void Low_congestion_without_accidents_is_Low_but_not_called_safe()
    {
        var result = RiskScorer.Calculate(40, Traffic("Low"), Accidents());
        Assert.Equal((0, "Low"), (result.Score, result.Level));
        Assert.Contains(result.Reasons, reason => reason.Contains("does not prove"));
    }

    [Fact]
    public void No_data_is_Unknown()
    {
        var result = RiskScorer.Calculate(40, null, Accidents());
        Assert.Null(result.Score);
        Assert.Equal("Unknown", result.Level);
    }

    [Fact]
    public void Missing_traffic_never_gives_Low()
    {
        Assert.Equal("Unknown", RiskScorer.Calculate(40, null, Accidents("Low")).Level);
        Assert.Equal("Medium", RiskScorer.Calculate(40, null, Accidents("High")).Level);
    }

    [Fact]
    public void Accident_points_stop_at_30()
    {
        var result = RiskScorer.Calculate(
            40, Traffic("Low"), Accidents("Low", "Low", "Low", "Low", "Low"));
        Assert.Equal((30, "Medium"), (result.Score, result.Level));
    }

    [Theory]
    [InlineData(50.0, 51, 10)]
    [InlineData(50.0, 50, 0)]
    [InlineData(null, 200, 0)]
    public void Speeding_adds_10_only_above_a_known_limit(
        double? limit, double speed, int expected)
    {
        var result = RiskScorer.Calculate(limit, Traffic("Low", speed), Accidents());
        Assert.Equal(expected, result.Score);
    }

    [Fact]
    public void Exactly_60_is_High()
    {
        var result = RiskScorer.Calculate(50, Traffic("High", 60), Accidents("Low"));
        Assert.Equal((60, "High"), (result.Score, result.Level));
    }
}
