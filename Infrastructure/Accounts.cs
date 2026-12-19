using Microsoft.Data.Sqlite;
using Takwira.Application;
using Takwira.Domain;

namespace Takwira.Infrastructure;

public sealed class Accounts(Database db) : IAccounts
{
    private const string Profile = "SELECT id, name, email, role, home, active FROM users";
    public Account? Find(string email) => db.One<Account>(Profile + " WHERE email=@email", new { email });
    public string Password(long id) => db.One<string>("SELECT password FROM users WHERE id=@id", new { id })!;
    public IReadOnlyList<Account> List() => db.All<Account>(Profile + " ORDER BY id DESC");

    public long Add(Account account, string hash)
    {
        try
        {
            return db.Insert("""
                INSERT INTO users(name,email,password,role,home) VALUES(@Name,@Email,@hash,@Role,@Home)
                """, new { account.Name, account.Email, hash, account.Role, account.Home });
        }
        catch (SqliteException e) when (e.SqliteExtendedErrorCode == 2067)
        {
            throw new RuleException("Cette adresse est déjà inscrite.", Failure.Conflict);
        }
    }

    public void Upgrade(long id, string hash) =>
        db.Execute("UPDATE users SET password=@hash WHERE id=@id", new { id, hash });
    public void ChangeHome(long id, string home) =>
        db.Execute("UPDATE users SET home=@home WHERE id=@id", new { id, home });

    public void ChangeAccess(long id, bool active) => db.Write(() =>
    {
        if (db.Execute("UPDATE users SET active=@active WHERE id=@id AND role!='admin'", new { id, active }) != 1)
            throw new RuleException("Compte introuvable ou protégé.");
        if (!active) db.Execute("DELETE FROM sessions WHERE uid=@id", new { id });
        return true;
    });
}
