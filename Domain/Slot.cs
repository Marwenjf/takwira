using static Takwira.Domain.RuleException;

namespace Takwira.Domain;

public readonly record struct MatchClock(DateOnly Day, int Minutes)
{
    public DateOnly MaxDay => Day.AddDays(90);
    public bool IsFuture(DateOnly day, int start) => day > Day || (day == Day && start > Minutes);
}

public sealed record Slot(DateOnly Day, int Start, int Duration)
{
    public int End => Start + Duration;

    public void Validate(MatchClock now)
    {
        Require(Day <= now.MaxDay && now.IsFuture(Day, Start), "Choisis un créneau futur dans les 90 jours.");
        Require(Start is >= 0 and <= 1380 && Start % 30 == 0 &&
                Duration is 60 or 90 or 120 && End <= 1440, "Créneau invalide.");
    }

    public decimal Cost(int hourlyPrice) => hourlyPrice * Duration / 60m;
}
