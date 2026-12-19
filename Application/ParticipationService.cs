using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed class ParticipationService(IParticipationStore participants, IBookingReader calendar,
    IUnitOfWork unit, TunisClock clock)
{
    public void Participate(Account actor, long id, bool join) => unit.Write(() =>
    {
        actor.Authorize(Roles.Player);
        var joined = participants.Joined(actor.Id, id);
        Require(joined.HasValue, "Invitation requise.", Failure.Forbidden);
        var booking = calendar.Get(id);
        booking.CheckUpcoming(clock.Now);
        Require(joined != join, "Participation déjà enregistrée.", Failure.Conflict);
        if (join)
        {
            booking.Team().CheckJoining(participants.Count(id));
            Require(participants.IsAvailable(id), "Ce match n’est plus disponible.", Failure.Conflict);
            Require(!participants.Busy(actor.Id, booking), "Tu joues déjà sur ce créneau.", Failure.Conflict);
        }
        participants.SetJoined(actor.Id, id, join);
        return true;
    });
}
