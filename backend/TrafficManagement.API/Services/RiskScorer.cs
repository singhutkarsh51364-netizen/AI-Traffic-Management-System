using TrafficManagement.API.Models;

namespace TrafficManagement.API.Services
{
    public record RiskResult(int? Score, string Level, List<string> Reasons);

    // Simple, visible scoring rules. The score is NOT an accident probability.
    //
    //   High congestion                      +40
    //   Medium congestion                    +20
    //   Each recorded accident               +10 (30 at most)
    //   Any High-severity accident           +20
    //   Average speed above the speed limit  +10
    //
    //   60 or more = High, 30 to 59 = Medium, below 30 = Low.
    //   Unknown = no traffic record, and the accidents alone do not
    //   reach Medium. Missing data must not look like a safe road.
    public static class RiskScorer
    {
        public static RiskResult Calculate(
            double? speedLimit,
            TrafficData? latestTraffic,
            IReadOnlyCollection<Accident> accidents)
        {
            int score = 0;
            var reasons = new List<string>();

            if (latestTraffic == null)
            {
                reasons.Add("No traffic record available");
            }
            else
            {
                switch (latestTraffic.CongestionLevel?.Trim().ToLowerInvariant())
                {
                    case "high":
                        score += 40;
                        reasons.Add("High traffic congestion");
                        break;
                    case "medium":
                    case "moderate":
                        score += 20;
                        reasons.Add("Moderate traffic congestion");
                        break;
                    case "low":
                        reasons.Add("Low traffic congestion");
                        break;
                }

                if (speedLimit > 0 && latestTraffic.AverageSpeed > speedLimit)
                {
                    score += 10;
                    reasons.Add("Average speed above speed limit");
                }
            }

            if (accidents.Count == 0)
            {
                reasons.Add("No recorded accidents (this does not prove the road is safe)");
            }
            else
            {
                score += Math.Min(accidents.Count * 10, 30);
                reasons.Add($"{accidents.Count} recorded accident(s)");
            }

            if (accidents.Any(a => string.Equals(
                    a.Severity?.Trim(), "High", StringComparison.OrdinalIgnoreCase)))
            {
                score += 20;
                reasons.Add("High-severity accident recorded");
            }

            if (latestTraffic == null && score < 30)
            {
                return new RiskResult(null, "Unknown", reasons);
            }

            var level = score >= 60 ? "High" : score >= 30 ? "Medium" : "Low";
            return new RiskResult(score, level, reasons);
        }
    }
}
