using System.Buffers.Binary;
using System.Security.Cryptography;
using System.Text;

namespace TrafficManagement.API.Services
{
    // The 6-digit codes of an authenticator app (RFC 6238, a new code every 30 seconds).
    public static class SecondStep
    {
        private const string Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

        // 160 random bits, written as 32 letters and digits for the authenticator app
        public static string CreateKey() => RandomNumberGenerator.GetString(Alphabet, 32);

        public static bool IsKey(string? key) =>
            key?.Length == 32 && key.All(letter => Alphabet.Contains(letter));

        // Returns the time step of the code, or null when the code is wrong. One step
        // earlier or later is accepted, because clocks differ a little.
        public static long? Check(string key, string? code, DateTimeOffset now)
        {
            if (code?.Length != 6) return null;
            var current = now.ToUnixTimeSeconds() / 30;
            long? found = null;
            for (var step = current - 1; step <= current + 1; step++)
            {
                if (CryptographicOperations.FixedTimeEquals(
                        Encoding.UTF8.GetBytes(GetCode(key, step)),
                        Encoding.UTF8.GetBytes(code)))
                {
                    found = step;
                }
            }
            return found;
        }

        public static string GetCode(string key, long step)
        {
            var counter = new byte[8];
            BinaryPrimitives.WriteInt64BigEndian(counter, step);
            // SHA-1 is what authenticator apps use. It is still sound inside HMAC.
            var hash = HMACSHA1.HashData(Decode(key), counter);
            var offset = hash[^1] & 0x0F;
            var number = BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(offset)) & 0x7FFFFFFF;
            return (number % 1_000_000).ToString("D6");
        }

        private static byte[] Decode(string key)
        {
            var bytes = new List<byte>();
            int buffer = 0, bits = 0;
            foreach (var letter in key)
            {
                buffer = (buffer << 5) | Alphabet.IndexOf(letter);
                bits += 5;
                if (bits < 8) continue;
                bits -= 8;
                bytes.Add((byte)(buffer >> bits));
                buffer &= (1 << bits) - 1;
            }
            return [.. bytes];
        }
    }
}
