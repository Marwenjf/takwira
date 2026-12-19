namespace Takwira.Domain;

public enum Failure { Invalid, Unauthenticated, Forbidden, Missing, Conflict }

public sealed class RuleException(string message, Failure reason = Failure.Invalid) : Exception(message)
{
    public Failure Reason { get; } = reason;

    public static void Require(bool condition, string message, Failure reason = Failure.Invalid)
    {
        if (!condition) throw new RuleException(message, reason);
    }
}

public static class Fields
{
    public static string Text(string? value, int max)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > max)
            throw new RuleException($"Champ obligatoire, {max} caractères maximum.");
        return value.Trim();
    }

    public static string Home(string? value) => string.IsNullOrWhiteSpace(value) ? "" : Text(value, 60);
}

public static class Roles
{
    public const string Player = "player";
    public const string Owner = "owner";
    public const string Admin = "admin";
}

public sealed record Account
{
    public long Id { get; init; }
    public string Name { get; init; } = "";
    public string Email { get; init; } = "";
    public string Role { get; init; } = "";
    public string Home { get; init; } = "";
    public bool Active { get; init; } = true;

    public void Authorize(params string[] roles) =>
        RuleException.Require(Active && roles.Contains(Role), "Accès refusé.", Failure.Forbidden);
}
