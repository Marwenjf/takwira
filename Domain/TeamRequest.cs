using static Takwira.Domain.RuleException;

namespace Takwira.Domain;

// Rules for one side of a match. The organizer already occupies one team place.
public readonly record struct TeamRequest(int TeamSize, int Needed, bool Closed)
{
    public void CheckOpening(int places)
    {
        Require(!Closed && Needed == 0, "Demande déjà publiée.", Failure.Conflict);
        Require(places > 0 && places < TeamSize,
            "Indique les places libres de ton équipe, sans compter la tienne.");
    }

    public void CheckClosing() =>
        Require(Needed > 0 && !Closed, "Aucune demande ouverte.", Failure.Conflict);

    public void CheckJoining(int participants) =>
        Require(!Closed && participants < Needed, "Équipe complète ou demande fermée.", Failure.Conflict);
}
