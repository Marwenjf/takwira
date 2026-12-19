using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed class MatchService(IMatchRequests requests, IBookingReader calendar, IPitchReader catalog,
    IUnitOfWork unit, TunisClock clock)
{
    public int Open(Account actor, long id, int needed) => unit.Write(() =>
    {
        var now = clock.Now;
        var booking = OrganizedBy(actor, id, now);
        booking.Team().CheckOpening(needed);
        Require(catalog.Get(booking.Pitch).Published, "Terrain indisponible.", Failure.Conflict);
        var recipients = requests.Invite(booking, needed, now);
        Require(recipients > 0, "Aucun joueur disponible à avertir. Réessaie plus tard.", Failure.Conflict);
        return recipients;
    });

    public void Close(Account actor, long id) => unit.Write(() =>
    {
        OrganizedBy(actor, id, clock.Now).Team().CheckClosing();
        requests.Close(id);
        return true;
    });

    private Booking OrganizedBy(Account actor, long id, MatchClock now)
    {
        actor.Authorize(Roles.Player);
        var booking = calendar.Get(id);
        Require(booking.Player == actor.Id, "Seul l’organisateur peut modifier la demande.", Failure.Forbidden);
        booking.CheckUpcoming(now);
        return booking;
    }
}
