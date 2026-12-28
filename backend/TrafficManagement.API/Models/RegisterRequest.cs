using System.ComponentModel.DataAnnotations;

namespace TrafficManagement.API.Models
{
    // What a visitor sends to create an account. There is no role here on purpose:
    // a new account is always an ordinary User.
    public class RegisterRequest : IValidatableObject
    {
        public const int MinimumPasswordLength = 10;

        // Names that could make people think an account belongs to the site
        private static readonly string[] ReservedWords =
            ["admin", "guest", "moderator", "official", "police", "root", "support", "system"];

        // Long enough to pass the length check, but among the first that attackers try
        private static readonly string[] CommonPasswords =
        [
            "1234567890", "0123456789", "0987654321", "9876543210", "12345678910",
            "1q2w3e4r5t", "abcdefghij", "administrator", "iloveyou123", "letmein123",
            "password12", "password123", "password1234", "qwerty12345", "qwerty123456",
            "qwertyuiop", "welcome123"
        ];

        [Required]
        [RegularExpression("^[A-Za-z0-9_]{3,30}$", ErrorMessage =
            "The username must have 3 to 30 letters, numbers or underscores.")]
        public string Username { get; set; } = string.Empty;

        [Required, MaxLength(200)]
        public string Password { get; set; } = string.Empty;

        public IEnumerable<ValidationResult> Validate(ValidationContext context)
        {
            if (ReservedWords.Any(word =>
                    Username.Contains(word, StringComparison.OrdinalIgnoreCase)))
            {
                yield return new ValidationResult(
                    "This username is not allowed. Choose another one.", [nameof(Username)]);
            }

            if (Password.Length < MinimumPasswordLength)
            {
                yield return new ValidationResult(
                    $"The password must have at least {MinimumPasswordLength} characters.",
                    [nameof(Password)]);
            }
            else if (Password.Distinct().Count() < 5 ||
                     Password.Contains(Username, StringComparison.OrdinalIgnoreCase) ||
                     CommonPasswords.Contains(Password, StringComparer.OrdinalIgnoreCase))
            {
                yield return new ValidationResult(
                    "This password is too easy to guess. Choose another one.",
                    [nameof(Password)]);
            }
        }
    }
}
