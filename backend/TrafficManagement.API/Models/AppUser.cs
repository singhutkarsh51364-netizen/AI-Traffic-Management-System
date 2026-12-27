using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace TrafficManagement.API.Models
{
    // A person who can log in. The real password is never stored, only its hash.
    [Index(nameof(Username), IsUnique = true)]
    public class AppUser
    {
        public int Id { get; set; }

        [MaxLength(50)]
        public string Username { get; set; } = string.Empty;

        public string PasswordHash { get; set; } = string.Empty;

        [MaxLength(20)]
        public string Role { get; set; } = AppRoles.User;
    }

    public static class AppRoles
    {
        public const string Admin = "Admin";
        public const string User = "User";
    }
}
