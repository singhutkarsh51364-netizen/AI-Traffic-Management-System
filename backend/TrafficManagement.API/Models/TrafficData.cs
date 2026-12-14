
namespace TrafficManagement.API.Models
{
    public class TrafficData
    {
        public int Id { get; set; }

        public int RoadId { get; set; }

        public int VehicleCount { get; set; }

        public double AverageSpeed { get; set; }

        public string CongestionLevel { get; set; } = "Low";

        public DateTime RecordedAt { get; set; } = DateTime.UtcNow;

        public Road? Road { get; set; }
    }
}
