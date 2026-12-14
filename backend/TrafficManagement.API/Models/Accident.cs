
namespace TrafficManagement.API.Models
{
    public class Accident
    {
        public int Id { get; set; }

        public int RoadId { get; set; }

        public DateTime AccidentDateTime { get; set; }

        public string Severity { get; set; } = string.Empty;

        public string WeatherCondition { get; set; } = string.Empty;

        public string LightCondition { get; set; } = string.Empty;

        public string? Description { get; set; }

        public int? VehiclesInvolved { get; set; }

        public Road? Road { get; set; }
    }
}
