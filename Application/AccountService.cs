using System.Net.Mail;
using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed class AccountService(IAccounts accounts, IPasswords passwords)
{
    public Account Register(Registration request)
    {
        Require(request.Role is Roles.Player or Roles.Owner, "Rôle invalide.");
        Require(request.Password?.Length is >= 8 and <= 128, "Mot de passe de 8 à 128 caractères requis.");
        var email = Fields.Text(request.Email, 180).ToLowerInvariant();
        Require(MailAddress.TryCreate(email, out var parsed) && parsed.Address == email &&
            parsed.Host.Contains('.'), "Adresse e-mail invalide.");
        var user = new Account
        {
            Name = Fields.Text(request.Name, 60), Email = email,
            Role = request.Role, Home = Fields.Home(request.Home)
        };
        return user with { Id = accounts.Add(user, passwords.Hash(request.Password!)) };
    }

    public Account Authenticate(Login credentials)
    {
        var user = accounts.Find(Fields.Text(credentials.Email, 180).ToLowerInvariant());
        if (user is null || credentials.Password?.Length is not (>= 8 and <= 128) ||
            !passwords.Verify(accounts.Password(user.Id), credentials.Password, out var upgrade))
            throw new RuleException("E-mail ou mot de passe incorrect.", Failure.Unauthenticated);
        Require(user.Active, "Compte suspendu.", Failure.Forbidden);
        if (upgrade) accounts.Upgrade(user.Id, passwords.Hash(credentials.Password));
        return user;
    }

    public void SetHome(Account actor, string? home) => accounts.ChangeHome(actor.Id, Fields.Home(home));

    public IReadOnlyList<Account> List(Account actor)
    {
        actor.Authorize(Roles.Admin);
        return accounts.List();
    }

    public void SetAccess(Account actor, long id, bool active)
    {
        actor.Authorize(Roles.Admin);
        accounts.ChangeAccess(id, active);
    }
}
