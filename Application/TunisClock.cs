using Takwira.Domain;

namespace Takwira.Application;

public sealed class TunisClock(TimeProvider time)
{
    private static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById("Africa/Tunis");

    public MatchClock Now
    {
        get
        {
            var local = TimeZoneInfo.ConvertTime(time.GetUtcNow(), Zone);
            return new(DateOnly.FromDateTime(local.DateTime), local.Hour * 60 + local.Minute);
        }
    }
}
