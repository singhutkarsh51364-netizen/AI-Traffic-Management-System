using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;

namespace TrafficManagement.API.Services
{
    // Slows down password guessing against one account, even when the tries come
    // from many addresses: 20 wrong passwords in 15 minutes pause that account's login.
    public sealed class LoginGuard : IDisposable
    {
        public const int MaximumFailures = 20;

        private readonly PartitionedRateLimiter<string> _failures =
            PartitionedRateLimiter.Create<string, string>(username =>
                RateLimitPartition.GetFixedWindowLimiter(
                    username.ToUpperInvariant(),
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = MaximumFailures,
                        Window = TimeSpan.FromMinutes(15)
                    }));

        // Asking for 0 permits checks the limit without using it up
        public bool IsPaused(string username)
        {
            using var lease = _failures.AttemptAcquire(username, 0);
            return !lease.IsAcquired;
        }

        public void AddFailure(string username) =>
            _failures.AttemptAcquire(username).Dispose();

        public void Dispose() => _failures.Dispose();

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
