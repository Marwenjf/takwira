using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed class BookingService(ICatalog catalog, ICalendar calendar, IUnitOfWork unit, TunisClock clock)
{
    public IReadOnlyList<Booking> List(Account actor) => calendar.List(actor);

    public Receipt Reserve(Account actor, Reservation request) => unit.Write(() =>
    {
        actor.Authorize(Roles.Player);
        var pitch = catalog.Get(request.PitchId);
        Require(pitch.Published, "Terrain indisponible.", Failure.Conflict);
        return Store(request, pitch, actor.Id);
    });

    public Receipt Block(Account actor, Reservation request) => unit.Write(() =>
    {
        var pitch = catalog.Get(request.PitchId);
        pitch.CheckOwner(actor);
        return Store(request, pitch, playerId: null);
    });

    private Receipt Store(Reservation request, Pitch pitch, long? playerId)
    {
        var slot = request.Slot ?? throw new RuleException("Créneau requis.");
        slot.Validate(clock.Now);
        Require(slot.Start >= pitch.Opens && slot.End <= pitch.Closes, "Terrain fermé.", Failure.Conflict);
        var total = playerId.HasValue ? slot.Cost(pitch.Price) : 0;
        Require(total == request.Total, "Tarif modifié. Actualise la recherche.", Failure.Conflict);
        var size = request.Size ?? pitch.Size;
        Require((pitch.Formats ?? [pitch.Size]).Contains(size), "Ce terrain ne propose pas ce format.");
        var id = calendar.Reserve(playerId, pitch.Id, slot, total, size);
        return new Receipt(id, total);
    }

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
