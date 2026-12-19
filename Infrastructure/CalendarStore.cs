using Microsoft.Data.Sqlite;
using Takwira.Application;
using Takwira.Domain;

namespace Takwira.Infrastructure;

public sealed class CalendarStore(Database db) : ICalendar
{
    private const string Details = """
        SELECT b.*, m.size, m.needed, m.closed, p.owner, p.name, p.area, p.address, p.lat, p.lon, u.name Customer, u.email Contact
        FROM bookings b LEFT JOIN matches m ON m.booking=b.id JOIN pitches p ON p.id=b.pitch LEFT JOIN users u ON u.id=b.player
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
        var rows = db.All<Booking>(Details + " WHERE " + scope + " ORDER BY b.day,b.start", new { actor.Id });
        if (actor.Role != Roles.Player) return rows;
        var members = db.All<(long Id, string Name)>("""
            SELECT b.id,u.name FROM invitations i JOIN users u ON u.id=i.uid
            JOIN bookings b ON b.id=i.booking WHERE b.player=@Id AND i.joined=1 ORDER BY u.name
            """, new { actor.Id }).ToLookup(x => x.Id, x => x.Name);
        return rows.Select(b => b with { Teammates = members[b.Id].ToArray() }).ToList();
    }

    public Booking Get(long id) =>
        db.One<Booking>(Details + " WHERE b.id=@id", new { id }) ?? throw Database.Missing();

    public bool HasIncompatibleBookings(Pitch next, bool moved, MatchClock now) =>
        db.One<bool>("""
            SELECT EXISTS(SELECT 1 FROM bookings WHERE pitch=@Id AND canceled=0
                AND (day>@day OR (day=@day AND start>@Minutes))
                AND (@moved OR start<@Opens OR end>@Closes))
            """, new { next.Id, day = now.Day.ToString("yyyy-MM-dd"), now.Minutes, moved, next.Opens, next.Closes });

    public long Reserve(long? player, long pitch, Slot slot, decimal total, int size)
    {
        try
        {
            var id = db.Insert("""
                INSERT INTO bookings(player,pitch,day,start,end,total)
                VALUES(@player,@pitch,@day,@Start,@End,@total)
                """, new { player, pitch, day = slot.Day.ToString("yyyy-MM-dd"), slot.Start, slot.End, total = (double)total });
            if (player.HasValue) db.Execute("INSERT INTO matches(booking,size) VALUES(@id,@size)", new { id, size });
            return id;
        }
        catch (SqliteException ex) when (ex.SqliteExtendedErrorCode == 1811 && ex.Message.Contains("slot_taken"))
        {
            throw new RuleException("Le terrain ou le joueur a déjà une réservation sur ce créneau.", Failure.Conflict);
        }
    }

    public void Cancel(long id) => db.Execute("UPDATE bookings SET canceled=1 WHERE id=@id", new { id });
}
