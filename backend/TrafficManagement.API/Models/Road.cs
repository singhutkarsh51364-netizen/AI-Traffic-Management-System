namespace TrafficManagement.API.Models
{
    public class Road
    {
        public int Id { get; set; }

        public string RoadName { get; set; } = string.Empty;

        public string City { get; set; } = string.Empty;

        public string RoadType { get; set; } = string.Empty;

        public double LengthKm { get; set; }

        public int NumberOfLanes { get; set; }

        public double? SpeedLimit { get; set; }

        public bool IsActive { get; set; } = true;

        public double? StartLatitude { get; set; }

        public double? StartLongitude { get; set; }

        public double? EndLatitude { get; set; }

        public double? EndLongitude { get; set; }
    }
}