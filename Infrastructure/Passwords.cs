using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Org.BouncyCastle.Crypto.Generators;
using Takwira.Application;

namespace Takwira.Infrastructure;

public sealed class Passwords : IPasswords
{
    private readonly PasswordHasher<object> hasher = new();
    private readonly object context = new();

    public string Hash(string password) => hasher.HashPassword(context, password);

    public bool Verify(string hash, string password, out bool upgrade)
    {
        // Old Node accounts migrate to Identity only after successful authentication.
        if (hash.Length == 161 && hash[32] == ':')
        {
            upgrade = true;
            var derived = SCrypt.Generate(Encoding.UTF8.GetBytes(password),
                Encoding.ASCII.GetBytes(hash[..32]), 16384, 8, 1, 64);
            return CryptographicOperations.FixedTimeEquals(derived, Convert.FromHexString(hash[33..]));
        }
        var result = hasher.VerifyHashedPassword(context, hash, password);
        upgrade = result == PasswordVerificationResult.SuccessRehashNeeded;
        return result != PasswordVerificationResult.Failed;
    }
}
