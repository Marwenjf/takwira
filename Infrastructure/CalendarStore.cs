using Microsoft.Data.Sqlite;
using Takwira.Application;
using Takwira.Domain;

namespace Takwira.Infrastructure;

public sealed class CalendarStore(Database db) : ICalendar
{
    private const string Details = """
        SELECT b.*, p.owner, p.name, p.area, p.address, p.lat, p.lon, u.name Customer, u.email Contact
        FROM bookings b JOIN pitches p ON p.id=b.pitch LEFT JOIN users u ON u.id=b.player
        """;

    public IReadOnlyList<Booking> List(Account actor)
    {
        var scope = actor.Role switch
        {
            Roles.Admin => "1=1",
            Roles.Owner => "p.owner=@Id",
            Roles.Player => "b.player=@Id",
            _ => throw new RuleException("Accès refusé.", Failure.Forbidden)
        };
        return db.All<Booking>(Details + " WHERE " + scope + " ORDER BY b.day,b.start", new { actor.Id });
    }

    public Booking Get(long id) =>
        db.One<Booking>(Details + " WHERE b.id=@id", new { id }) ?? throw Database.Missing();

    public bool HasIncompatibleBookings(Pitch next, bool moved, MatchClock now) =>
        db.One<bool>("""
            SELECT EXISTS(SELECT 1 FROM bookings WHERE pitch=@Id AND canceled=0
                AND (day>@day OR (day=@day AND start>@Minutes))
                AND (@moved OR start<@Opens OR end>@Closes))
            """, new { next.Id, day = now.Day.ToString("yyyy-MM-dd"), now.Minutes, moved, next.Opens, next.Closes });

    public long Reserve(long? player, long pitch, Slot slot, decimal total)
    {
        try
        {
            return db.Insert("""
                INSERT INTO bookings(player,pitch,day,start,end,total)
                VALUES(@player,@pitch,@day,@Start,@End,@total)
                """, new { player, pitch, day = slot.Day.ToString("yyyy-MM-dd"), slot.Start, slot.End, total = (double)total });
        }
        catch (SqliteException ex) when (ex.SqliteExtendedErrorCode == 1811 && ex.Message.Contains("slot_taken"))
        {
            throw new RuleException("Le terrain ou le joueur a déjà une réservation sur ce créneau.", Failure.Conflict);
        }
    }

    public void Cancel(long id) => db.Execute("UPDATE bookings SET canceled=1 WHERE id=@id", new { id });
}
