using Takwira.Domain;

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

public interface IMatchInbox
{
    IReadOnlyList<Invitation> Inbox(long uid, MatchClock now);
    MatchPreferences Preferences(long uid);
    void Configure(long uid, MatchPreferences options);
    void Read(long uid, long booking);
}

public interface IMatchRequests
{
    int Invite(Booking booking, int needed, MatchClock now);
    void Close(long booking);
}

public interface IParticipationStore
{
    bool? Joined(long uid, long booking);
    void SetJoined(long uid, long booking, bool joined);
    bool Busy(long uid, Booking booking);
    int Count(long booking);
    bool IsAvailable(long booking);
}
