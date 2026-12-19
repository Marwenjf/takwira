using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed class BookingService(ICatalog catalog, ICalendar calendar, IUnitOfWork unit, TunisClock clock)
{
    public IReadOnlyList<Booking> List(Account actor) => calendar.List(actor);

    public Receipt Reserve(Account actor, Reservation request, bool block) => unit.Write(() =>
    {
        var slot = request.Slot ?? throw new RuleException("Créneau requis.");
        slot.Validate(clock.Now);
        var pitch = catalog.Get(request.PitchId);
        if (block) pitch.CheckOwner(actor);
        else
        {
            actor.Authorize(Roles.Player);
            Require(pitch.Published, "Terrain indisponible.", Failure.Conflict);
        }

        Require(slot.Start >= pitch.Opens && slot.End <= pitch.Closes, "Terrain fermé.", Failure.Conflict);
        var total = block ? 0 : slot.Cost(pitch.Price);
        Require(total == request.Total, "Tarif modifié. Actualise la recherche.", Failure.Conflict);
        var size = request.Size ?? pitch.Size;
        Require(pitch.Formats!.Contains(size), "Ce terrain ne propose pas ce format.");
        var id = calendar.Reserve(block ? null : actor.Id, pitch.Id, slot, total, size);
        return new Receipt(id, total);
    });

    public void Cancel(Account actor, long id) => unit.Write(() =>
    {
        var booking = calendar.Get(id);
        Require(actor.Role == Roles.Admin || booking.Player == actor.Id || booking.Owner == actor.Id,
            "Accès refusé.", Failure.Forbidden);
        var day = DateOnly.ParseExact(booking.Day, "yyyy-MM-dd");
        Require(!booking.Canceled && clock.Now.IsFuture(day, booking.Start),
            "Ce créneau ne peut plus être annulé.", Failure.Conflict);
        calendar.Cancel(id);
        return true;
    });
}
