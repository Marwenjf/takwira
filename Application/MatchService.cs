using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed record RequestPlayers(int Needed);
public sealed record MatchPreferences(bool Enabled, int Format);
public sealed record Invitation
{
    public long Booking { get; init; }
    public string Reason { get; init; } = "";
    public string Organizer { get; init; } = "";
    public string Name { get; init; } = "";
    public string Address { get; init; } = "";
    public string Area { get; init; } = "";
    public double Lat { get; init; }
    public double Lon { get; init; }
    public string Day { get; init; } = "";
    public int Start { get; init; }
    public int End { get; init; }
    public int Size { get; init; }
    public int Remaining { get; init; }
    public bool Joined { get; init; }
    public bool Unread { get; init; }
    public bool Canceled { get; init; }
}

public interface IMatches
{
    IReadOnlyList<Invitation> Inbox(long uid, MatchClock now);
    MatchPreferences Preferences(long uid);
    void Configure(long uid, MatchPreferences options);
    int Invite(Booking booking, int needed, MatchClock now);
    void Close(long booking);
    void Read(long uid, long booking);
    bool? Joined(long uid, long booking);
    void SetJoined(long uid, long booking, bool joined);
    bool Busy(long uid, Booking booking);
    int Count(long booking);
    bool IsAvailable(long booking);
}

public sealed class MatchService(IMatches matches, ICalendar calendar, ICatalog catalog,
    IUnitOfWork unit, TunisClock clock)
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

    private Booking Upcoming(Account actor, long id, bool organizer)
    {
        actor.Authorize(Roles.Player);
        var b = calendar.Get(id);
        if (organizer) Require(b.Player == actor.Id, "Seul l’organisateur peut modifier la demande.", Failure.Forbidden);
        Require(!b.Canceled && clock.Now.IsFuture(DateOnly.ParseExact(b.Day, "yyyy-MM-dd"), b.Start),
            "Match annulé ou déjà commencé.", Failure.Conflict);
        return b;
    }

    public int Open(Account actor, long id, int needed) => unit.Write(() =>
    {
        var b = Upcoming(actor, id, true);
        Require(b.Needed == 0, "Demande déjà publiée.", Failure.Conflict);
        Require(needed > 0 && needed < b.Size, "Indique les places libres de ton équipe, sans compter la tienne.");
        Require(catalog.Get(b.Pitch).Published, "Terrain indisponible.", Failure.Conflict);
        var recipients = matches.Invite(b, needed, clock.Now);
        Require(recipients > 0, "Aucun joueur disponible à avertir. Réessaie plus tard.", Failure.Conflict);
        return recipients;
    });

    public void Close(Account actor, long id) => unit.Write(() =>
    {
        var b = Upcoming(actor, id, true);
        Require(b.Needed > 0 && !b.Closed, "Aucune demande ouverte.", Failure.Conflict);
        matches.Close(id);
        return true;
    });

    public void Participate(Account actor, long id, bool join) => unit.Write(() =>
    {
        actor.Authorize(Roles.Player);
        var joined = matches.Joined(actor.Id, id);
        Require(joined.HasValue, "Invitation requise.", Failure.Forbidden);
        var b = Upcoming(actor, id, false);
        Require(joined != join, "Participation déjà enregistrée.", Failure.Conflict);
        if (join)
        {
            Require(!b.Closed && matches.Count(id) < b.Needed, "Équipe complète ou demande fermée.", Failure.Conflict);
            Require(matches.IsAvailable(id),
                "Ce match n’est plus disponible.", Failure.Conflict);
            Require(!matches.Busy(actor.Id, b), "Tu joues déjà sur ce créneau.", Failure.Conflict);
        }
        matches.SetJoined(actor.Id, id, join);
        return true;
    });
}
