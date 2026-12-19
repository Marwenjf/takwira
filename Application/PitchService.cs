using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed class PitchService(ICatalog catalog, ICalendar calendar, IUnitOfWork unit, TunisClock clock)
{
    public IReadOnlyList<Pitch> List(Account actor)
    {
        actor.Authorize(Roles.Owner, Roles.Admin);
        return catalog.Managed(actor.Role == Roles.Owner ? actor.Id : null);
    }

    public long Save(Account actor, long id, Pitch input)
    {
        actor.Authorize(Roles.Owner);
        var pitch = input.Normalize() with { Owner = actor.Id, Id = id, Approved = false, Visible = true };
        if (id == 0) return unit.Write(() => catalog.Save(pitch));

        return unit.Write(() =>
        {
            var old = catalog.Get(id);
            old.CheckOwner(actor);
            var moved = pitch.ChangedLocationOrFormat(old);
            Require(!calendar.HasIncompatibleBookings(pitch, moved, clock.Now),
                "Modification incompatible avec les réservations ou blocages à venir.", Failure.Conflict);
            return catalog.Save(pitch with { Approved = old.Approved && !moved && pitch.Name == old.Name });
        });
    }

    public void Publish(Account actor, long id, bool approved)
    {
        actor.Authorize(Roles.Admin);
        catalog.SetApproval(id, approved);
    }

    public void Show(Account actor, long id, bool visible)
    {
        catalog.Get(id).CheckOwner(actor);
        catalog.SetVisibility(id, visible);
    }

    public void Favorite(Account actor, long id, bool on)
    {
        actor.Authorize(Roles.Player);
        Require(!on || catalog.Get(id).Published, "Terrain indisponible.");
        catalog.SetFavorite(actor.Id, id, on);
    }
}
