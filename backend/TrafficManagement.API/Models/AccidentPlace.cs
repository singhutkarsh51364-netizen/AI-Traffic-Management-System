using System.ComponentModel.DataAnnotations;

namespace TrafficManagement.API.Models
{
    // A place where accidents were reported, with its source. It never has a risk
    // score, because the sources do not say how many accidents happened there.
    public class AccidentPlace
    {
        public int Id { get; set; }

        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(20)]
        public string Kind { get; set; } = PlaceKinds.UserReport;

        // One "latitude,longitude" point, or several with ; between them for a long road
        [MaxLength(2000)]
        public string Path { get; set; } = string.Empty;

        public bool IsApproximate { get; set; }

        [MaxLength(500)]
        public string? Details { get; set; }

        [MaxLength(200)]
        public string? SourceName { get; set; }

        [MaxLength(500)]
        public string? SourceUrl { get; set; }

        // When the source was published, or when the reported accident happened
        public DateTime Date { get; set; }

        // Visitors see a place only after the Admin has approved it
        public bool IsApproved { get; set; }

        // Shown to the Admin only
        [MaxLength(50)]
        public string? SubmittedBy { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }

    public static class PlaceKinds
    {
        public const string BlackSpot = "BlackSpot";
        public const string UserReport = "UserReport";
    }

    // What a logged-in person may send. Kind, source and approval are not in it.
    public class AccidentReportInput : IValidatableObject
    {
        [Required, StringLength(100, MinimumLength = 3)]
        public string Name { get; set; } = string.Empty;

        [Required, Range(6, 38, ErrorMessage = "The place must be in India.")]
        public double? Latitude { get; set; }

        [Required, Range(68, 98, ErrorMessage = "The place must be in India.")]
        public double? Longitude { get; set; }

        [Required]
        public DateTime? Date { get; set; }

        [StringLength(300)]
        public string? Details { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext context) =>
            InputChecks.CheckDate(Date, nameof(Date));

        public AccidentPlace ToPlace(string? username) => new()
        {
            Name = Name.Trim(),
            Kind = PlaceKinds.UserReport,
            Path = FormattableString.Invariant($"{Latitude:F5},{Longitude:F5}"),
            IsApproximate = true,
            Details = string.IsNullOrWhiteSpace(Details) ? null : Details.Trim(),
            Date = Date!.Value,
            IsApproved = false,
            SubmittedBy = username
        };
    }
}
