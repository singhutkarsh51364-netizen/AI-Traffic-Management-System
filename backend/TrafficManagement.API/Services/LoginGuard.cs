using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;

namespace TrafficManagement.API.Services
{
    // Slows down guessing against one account, even when the tries come from many
    // addresses. 20 wrong passwords in 15 minutes pause that account's login. Codes have
    // only 6 digits, so 5 wrong ones do, but only the right password allows a try.
    public sealed class LoginGuard : IDisposable
    {
        public const int MaximumFailures = 20;
        public const int MaximumCodeFailures = 5;

        private readonly PartitionedRateLimiter<string> _passwords = CreateLimiter(MaximumFailures);
        private readonly PartitionedRateLimiter<string> _codes = CreateLimiter(MaximumCodeFailures);

        private static PartitionedRateLimiter<string> CreateLimiter(int failures) =>
            PartitionedRateLimiter.Create<string, string>(username =>
                RateLimitPartition.GetFixedWindowLimiter(
                    username.ToUpperInvariant(),
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = failures,
                        Window = TimeSpan.FromMinutes(15)
                    }));

        public bool IsPaused(string username) => IsFull(_passwords, username);
        public void AddFailure(string username) => _passwords.AttemptAcquire(username).Dispose();

        public bool IsCodePaused(string username) => IsFull(_codes, username);
        public void AddCodeFailure(string username) => _codes.AttemptAcquire(username).Dispose();

        // Asking for 0 permits checks the limit without using it up
        private static bool IsFull(PartitionedRateLimiter<string> limiter, string username)
        {
            using var lease = limiter.AttemptAcquire(username, 0);
            return !lease.IsAcquired;
        }

        public void Dispose()
        {
            _passwords.Dispose();
            _codes.Dispose();
        }

        // One home or phone gets a whole block of IPv6 addresses, so count the block
        public static string GetAddressKey(IPAddress? address)
        {
            if (address == null) return "unknown";
            if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
            return address.AddressFamily == AddressFamily.InterNetworkV6
                ? Convert.ToHexString(address.GetAddressBytes(), 0, 8)
                : address.ToString();
        }
    }
}
