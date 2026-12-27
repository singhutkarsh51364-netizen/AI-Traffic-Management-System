using System.ComponentModel.DataAnnotations;

namespace TrafficManagement.API.Models
{
    // What the Admin is allowed to send. The checks run before anything is saved.
    public class RoadInput : IValidatableObject
    {
        [Required, StringLength(100)]
        public string RoadName { get; set; } = string.Empty;

        [Required, StringLength(100)]
        public string City { get; set; } = string.Empty;

        [Required, StringLength(50)]
        public string RoadType { get; set; } = string.Empty;

        [Range(0.01, 5000)]
        public double LengthKm { get; set; }

        [Range(1, 20)]
        public int NumberOfLanes { get; set; }

        [Range(1, 200)]
        public double? SpeedLimit { get; set; }

        public bool IsActive { get; set; } = true;

        [Range(-90, 90)]
        public double? StartLatitude { get; set; }

        [Range(-180, 180)]
        public double? StartLongitude { get; set; }

        [Range(-90, 90)]
        public double? EndLatitude { get; set; }

        [Range(-180, 180)]
        public double? EndLongitude { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext context)
        {
            var filled = new[] { StartLatitude, StartLongitude, EndLatitude, EndLongitude }
                .Count(value => value.HasValue);

            if (filled is not (0 or 4))
            {
                yield return new ValidationResult(
                    "Enter all four coordinates, or leave all four empty.",
                    [nameof(StartLatitude)]);
            }
            else if (filled == 4 &&
                     StartLatitude == EndLatitude &&
                     StartLongitude == EndLongitude)
            {
                yield return new ValidationResult(
                    "The start and end of the road must be different places.",
                    [nameof(EndLatitude)]);
            }
        }

        public void CopyTo(Road road)
        {
            road.RoadName = RoadName.Trim();
            road.City = City.Trim();
            road.RoadType = RoadType.Trim();
            road.LengthKm = LengthKm;
            road.NumberOfLanes = NumberOfLanes;
            road.SpeedLimit = SpeedLimit;
            road.IsActive = IsActive;
            road.StartLatitude = StartLatitude;
            road.StartLongitude = StartLongitude;
            road.EndLatitude = EndLatitude;
            road.EndLongitude = EndLongitude;
        }
    }

    public class TrafficInput : IValidatableObject
    {
        public int RoadId { get; set; }

        [Range(0, 1000000)]
        public int VehicleCount { get; set; }

        [Range(0, 300)]
        public double AverageSpeed { get; set; }

        [Required, AllowedValues("Low", "Medium", "Moderate", "High",
            ErrorMessage = "Congestion must be Low, Medium or High.")]
        public string CongestionLevel { get; set; } = "Low";

        public DateTime RecordedAt { get; set; } = DateTime.UtcNow;

        public IEnumerable<ValidationResult> Validate(ValidationContext context) =>
            InputChecks.CheckDate(RecordedAt, nameof(RecordedAt));
    }

    public class AccidentInput : IValidatableObject
    {
        public int RoadId { get; set; }

        [Required]
        public DateTime? AccidentDateTime { get; set; }

        [Required, AllowedValues("Low", "Medium", "High",
            ErrorMessage = "Severity must be Low, Medium or High.")]
        public string Severity { get; set; } = string.Empty;

        [Required, StringLength(50)]
        public string WeatherCondition { get; set; } = string.Empty;

        [Required, StringLength(50)]
        public string LightCondition { get; set; } = string.Empty;

        [StringLength(500)]
        public string? Description { get; set; }

        [Range(1, 500)]
        public int? VehiclesInvolved { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext context) =>
            InputChecks.CheckDate(AccidentDateTime, nameof(AccidentDateTime));
    }

    internal static class InputChecks
    {
        // One day of slack, because the server may be in another time zone.
        public static IEnumerable<ValidationResult> CheckDate(DateTime? date, string name)
        {
            if (date < new DateTime(2000, 1, 1) || date > DateTime.UtcNow.AddDays(1))
            {
                yield return new ValidationResult(
                    "The date must be after the year 2000 and not in the future.", [name]);
            }
        }
    }
}
