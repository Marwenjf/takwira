using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed class InboxService(IMatchInbox matches, TunisClock clock)
{
    public IReadOnlyList<Invitation> Inbox(Account actor)
    {
        actor.Authorize(Roles.Player);
        return matches.Inbox(actor.Id, clock.Now);
    }

    public MatchPreferences Preferences(Account actor)
    {
        actor.Authorize(Roles.Player);
        return matches.Preferences(actor.Id);
    }

    public void Configure(Account actor, MatchPreferences options)
    {
        actor.Authorize(Roles.Player);
        Require(options.Format == 0 || Pitch.IsFormat(options.Format), "Format invalide.");
        matches.Configure(actor.Id, options);
    }

    public void Read(Account actor, long id)
    {
        actor.Authorize(Roles.Player);
        matches.Read(actor.Id, id);
    }
}
