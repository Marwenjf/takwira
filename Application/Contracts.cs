using Takwira.Domain;

namespace Takwira.Application;

public sealed record Registration(string Email, string Password, string Name, string Role, string? Home);
public sealed record Login(string Email, string Password);
public sealed record Search(Slot Slot, string? Area, Point? Gps, int Radius);
public sealed record Offer(Pitch Pitch, decimal Total, double? Distance, bool Favorite);
public sealed record Reservation(long PitchId, Slot Slot, decimal Total, int? Size = null);
public sealed record Receipt(long Id, decimal Total);
public sealed record Booking
{
    public long Id { get; init; }
    public int Size { get; init; }
    public int Needed { get; init; }
    public bool Closed { get; init; }
    public string[] Teammates { get; init; } = [];
    public long? Player { get; init; }
    public long Owner { get; init; }
    public long Pitch { get; init; }
    public string Day { get; init; } = "";
    public int Start { get; init; }
    public int End { get; init; }
    public decimal Total { get; init; }
    public bool Canceled { get; init; }
    public string Name { get; init; } = "";
    public string Address { get; init; } = "";
    public string Area { get; init; } = "";
    public double Lat { get; init; }
    public double Lon { get; init; }
    public string? Customer { get; init; }
    public string? Contact { get; init; }

    public TeamRequest Team() => new(Size, Needed, Closed);

    public void CheckUpcoming(MatchClock now) =>
        RuleException.Require(!Canceled && now.IsFuture(DateOnly.ParseExact(Day, "yyyy-MM-dd"), Start),
            "Match annulé ou déjà commencé.", Failure.Conflict);
}

public interface IAccounts
{
    Account? Find(string email);
    string Password(long id);
    long Add(Account account, string hash);
    void Upgrade(long id, string hash);
    void ChangeHome(long id, string home);
    void ChangeAccess(long id, bool active);
    IReadOnlyList<Account> List();
}

public interface IPasswords
{
    string Hash(string password);
    bool Verify(string hash, string password, out bool upgrade);
}

public interface IPitchReader
{
    Pitch Get(long id);
}

public interface ICatalog : IPitchReader
{
    IReadOnlyList<Pitch> Managed(long? owner);
    IEnumerable<Pitch> Available(Slot slot);
    IEnumerable<Pitch> Centers();
    HashSet<long> Favorites(long uid);
    void SetFavorite(long uid, long id, bool on);
    long Save(Pitch pitch);
    void SetApproval(long id, bool on);
    void SetVisibility(long id, bool on);
}

public interface IBookingReader
{
    Booking Get(long id);
}

public interface ICalendar : IBookingReader
{
    IReadOnlyList<Booking> List(Account actor);
    bool HasIncompatibleBookings(Pitch next, bool moved, MatchClock now);
    long Reserve(long? player, long pitch, Slot slot, decimal total, int size);
    void Cancel(long id);
}

// One atomic write spans authorization, current availability and persistence.
public interface IUnitOfWork
{
    T Write<T>(Func<T> operation);
}
