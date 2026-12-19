using System.Security.Cryptography;
using Takwira.Application;
using Takwira.Domain;

namespace Takwira.Infrastructure;

public static class Bootstrap
{
    public static void Initialize(Database db, IAccounts accounts, IPasswords hashes, bool demo,
        string? adminEmail, string? adminPassword)
    {
        using var stream = typeof(Bootstrap).Assembly.GetManifestResourceStream("Takwira.Infrastructure.Schema.sql")!;
        using var reader = new StreamReader(stream);
        db.Execute(reader.ReadToEnd());
        var initialized = db.One<bool>("SELECT EXISTS(SELECT 1 FROM users WHERE role='admin')");
        if (initialized)
        {
            if (demo && accounts.Find("teammate@example.test") is null)
                AddTeammate(accounts, hashes.Hash(Convert.ToHexString(RandomNumberGenerator.GetBytes(32))));
            return;
        }
        db.Write(() =>
        {
            if (demo)
            {
                var hash = hashes.Hash(Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));
                long Add(string name, string role, string home = "") => accounts.Add(new Account
                    { Name = name, Role = role, Email = role + "@example.test", Home = home }, hash);
                var owner = Add("Amine", Roles.Owner);
                Add("Yassine", Roles.Player, "La Marsa");
                Add("Salma", Roles.Admin);
                AddTeammate(accounts, hash);
                db.Execute("""
                    INSERT INTO pitches(owner,name,area,address,lat,lon,size,price,opens,closes,photo,approved) VALUES
                    (@owner,'Marsa Foot Club','La Marsa','Avenue de la Plage',36.884,10.329,5,80,420,1440,'sea',1),
                    (@owner,'Arena Carthage','Carthage','Rue de Byrsa',36.861,10.319,6,90,420,1440,'night',1),
                    (@owner,'Le Five Gammarth','La Marsa','Route de Gammarth',36.91,10.291,5,70,420,1440,'sunset',1),
                    (@owner,'Lac Football Park','Les Berges du Lac','Rue du Lac Léman',36.844,10.269,7,110,420,1440,'night',1),
                    (@owner,'Ariana Soccer','Ariana Ville','Avenue de la Liberté',36.867,10.19,6,85,420,1440,'sunset',1),
                    (@owner,'Sousse Beach Foot','Sousse Médina','Boulevard de la Corniche',35.839,10.638,5,75,420,1440,'sea',1)
                    """, new { owner });
                db.Execute("""
                    INSERT INTO pitch_formats SELECT id,size FROM pitches;
                    INSERT INTO pitch_formats VALUES(1,6),(1,7),(1,8),(1,11);
                    """);
                return true;
            }
            if (adminPassword?.Length is not (>= 12 and <= 128) ||
                !System.Net.Mail.MailAddress.TryCreate(adminEmail, out var address))
                throw new InvalidOperationException("Définir ADMIN_EMAIL et ADMIN_PASSWORD (12 à 128 caractères).");
            accounts.Add(new Account { Name = "Admin", Email = address.Address.ToLowerInvariant(), Role = Roles.Admin },
                hashes.Hash(adminPassword));
            return true;
        });
    }

    private static void AddTeammate(IAccounts accounts, string hash) =>
        accounts.Add(new Account
        {
            Name = "Nour", Role = Roles.Player, Email = "teammate@example.test", Home = "La Marsa"
        }, hash);
}
