using System.Security.Cryptography;
using System.Text;
using Takwira.Domain;

namespace Takwira.Infrastructure;

public sealed class Sessions(Database db, TimeProvider clock)
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);
    private long Now => clock.GetUtcNow().ToUnixTimeMilliseconds();
    private static string Digest(string value) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

    public Account? Resolve(string? value) => value?.Length != 64 ? null : db.One<Account>("""
        SELECT id,name,email,role,home,active FROM users JOIN sessions ON uid=id
        WHERE token=@token AND expires>@now AND active=1
        """, new { token = Digest(value), now = Now });

    public string Start(Account user, string? previous)
    {
        RuleException.Require(user.Active, "Compte suspendu.", Failure.Forbidden);
        var value = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
        db.Write(() =>
        {
            End(previous);
            db.Execute("DELETE FROM sessions WHERE expires<=@now", new { now = Now });
            return db.Execute("INSERT INTO sessions(token,uid,expires) VALUES(@token,@Id,@expires)",
                new { token = Digest(value), user.Id, expires = Now + (long)Lifetime.TotalMilliseconds });
        });
        return value;
    }

    public void End(string? value)
    {
        if (value != null) db.Execute("DELETE FROM sessions WHERE token=@token", new { token = Digest(value) });
    }
}
