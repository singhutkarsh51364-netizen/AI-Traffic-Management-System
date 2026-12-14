
namespace TrafficManagement.API.Models
{
    public class Prediction
    {
        public int Id { get; set; }

        public int RoadId { get; set; }

        public double AccidentRiskScore { get; set; }

        public string RiskLevel { get; set; } = string.Empty;

        public string PredictedCongestion { get; set; } = string.Empty;

        public DateTime PredictedAt { get; set; } = DateTime.UtcNow;

        public string ModelVersion { get; set; } = string.Empty;

        public Road? Road { get; set; }
    }
}
