using Takwira.Application;
using Takwira.Domain;

namespace Takwira.Infrastructure;

public sealed class MatchStore(Database db) : IMatchInbox, IMatchRequests, IParticipationStore
{
    public MatchPreferences Preferences(long uid) => new(
        db.One<bool>("SELECT COALESCE((SELECT enabled FROM match_preferences WHERE uid=@uid),1)", new { uid }),
        db.One<int>("SELECT format FROM match_preferences WHERE uid=@uid", new { uid }));

    public void Configure(long uid, MatchPreferences options) =>
        db.Execute("INSERT OR REPLACE INTO match_preferences(uid,enabled,format) VALUES(@uid,@Enabled,@Format)",
            new { uid, options.Enabled, options.Format });

    public IReadOnlyList<Invitation> Inbox(long uid, MatchClock now) =>
        db.All<Invitation>("""
            SELECT * FROM match_feed WHERE uid=@uid AND (day>@today OR (day=@today AND start>@Minutes))
            AND (joined OR (available AND NOT canceled AND NOT closed AND remaining>0))
            ORDER BY unread DESC,day,start,booking DESC
            """, new { uid, today = now.Day.ToString("yyyy-MM-dd"), now.Minutes });

    public int Invite(Booking booking, int needed, MatchClock now)
    {
        db.Execute("UPDATE matches SET needed=@needed WHERE booking=@Id", new { booking.Id, needed });
        // One candidate row per player even when several criteria overlap.
        return db.Execute("""
            WITH history AS (
                SELECT pm.uid,b.pitch,b.player,p.area,m.size
                FROM player_matches pm JOIN bookings b ON b.id=pm.booking
                JOIN pitches p ON p.id=b.pitch JOIN matches m ON m.booking=b.id
                WHERE b.day<@today OR (b.day=@today AND b.end<=@Minutes)
            ), audience AS (
                SELECT u.id, CASE
                    WHEN EXISTS(SELECT 1 FROM favorites WHERE uid=u.id AND pitch=@Pitch) THEN 'favorite'
                    WHEN EXISTS(SELECT 1 FROM history WHERE uid=u.id AND pitch=@Pitch) THEN 'pitch'
                    WHEN u.home=@Area COLLATE NOCASE THEN 'home'
                    WHEN EXISTS(SELECT 1 FROM history WHERE uid=u.id AND area=@Area COLLATE NOCASE) THEN 'area'
                    WHEN EXISTS(SELECT 1 FROM history WHERE uid=u.id AND player=@Player) THEN 'team'
                    WHEN pref.format=@Size THEN 'format'
                    WHEN EXISTS(SELECT 1 FROM history WHERE uid=u.id AND size=@Size) THEN 'history'
                END reason
                FROM users u LEFT JOIN match_preferences pref ON pref.uid=u.id
                WHERE u.role='player' AND u.active AND u.id<>@Player AND COALESCE(pref.enabled,1)
                    AND COALESCE(pref.format,0) IN (0,@Size)
                    AND NOT EXISTS (
                        SELECT 1 FROM player_matches pm JOIN bookings b ON b.id=pm.booking
                        WHERE pm.uid=u.id AND b.day=@Day AND b.start<@End AND b.end>@Start)
            )
            INSERT INTO invitations(booking,uid,reason)
            SELECT @Id,id,reason FROM audience WHERE reason IS NOT NULL
            """, new { booking.Id, booking.Pitch, booking.Area, booking.Player, booking.Size,
                booking.Day, booking.Start, booking.End, today = now.Day.ToString("yyyy-MM-dd"), now.Minutes });
    }

    public bool Busy(long uid, Booking booking) => db.One<bool>("""
        SELECT EXISTS(SELECT 1 FROM player_matches pm JOIN bookings b ON b.id=pm.booking
            WHERE pm.uid=@uid AND b.day=@Day AND b.start<@End AND b.end>@Start)
        """, new { uid, booking.Day, booking.Start, booking.End });

    public void Close(long booking) =>
        db.Execute("UPDATE matches SET closed=1 WHERE booking=@booking", new { booking });

    public void Read(long uid, long booking) =>
        db.Execute("UPDATE invitations SET unread=0 WHERE uid=@uid AND booking=@booking", new { uid, booking });

    public bool? Joined(long uid, long booking) =>
        db.One<bool?>("SELECT joined FROM invitations WHERE uid=@uid AND booking=@booking", new { uid, booking });

    public bool IsAvailable(long booking) =>
        db.One<bool>("SELECT available FROM match_feed WHERE booking=@booking LIMIT 1", new { booking });

    public int Count(long booking) =>
        db.One<int>("SELECT count(*) FROM invitations WHERE booking=@booking AND joined=1", new { booking });

    public void SetJoined(long uid, long booking, bool joined) =>
        db.Execute("UPDATE invitations SET joined=@joined,unread=0 WHERE uid=@uid AND booking=@booking",
            new { uid, booking, joined });
}
