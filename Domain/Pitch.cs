using static Takwira.Domain.RuleException;

namespace Takwira.Domain;

public sealed record Point(double Lat, double Lon)
{
    public void Validate() => Require(Math.Abs(Lat) <= 90 && Math.Abs(Lon) <= 180,
        "Coordonnées GPS invalides.");

    public double DistanceTo(Point other)
    {
        const double radians = Math.PI / 180;
        var latitude = Math.Sin((Lat - other.Lat) * radians / 2);
        var longitude = Math.Sin((Lon - other.Lon) * radians / 2);
        var h = latitude * latitude + Math.Cos(Lat * radians) *
            Math.Cos(other.Lat * radians) * longitude * longitude;
        return 12742 * Math.Asin(Math.Sqrt(Math.Min(h, 1)));
    }
}

public sealed record Pitch
{
    public long Id { get; init; }
    public long Owner { get; init; }
    public string Name { get; init; } = "";
    public string Area { get; init; } = "";
    public string Address { get; init; } = "";
    public double Lat { get; init; }
    public double Lon { get; init; }
    public int Size { get; init; }
    public int[]? Formats { get; init; }
    public static bool IsFormat(int size) => size is 5 or 6 or 7 or 8 or 11;
    public int Price { get; init; }
    public int Opens { get; init; }
    public int Closes { get; init; }
    public string Photo { get; init; } = "";
    public bool Visible { get; init; } = true;
    public bool Approved { get; init; }
    public bool Active { get; init; } = true;
    public string Manager { get; init; } = "";
    public bool Published => Visible && Approved && Active;

    public void CheckOwner(Account actor)
    {
        actor.Authorize(Roles.Owner);
        Require(Owner == actor.Id, "Ce terrain appartient à un autre propriétaire.", Failure.Forbidden);
    }

    public bool ChangedLocationOrFormat(Pitch old) => Area != old.Area || Address != old.Address ||
        Lat != old.Lat || Lon != old.Lon || !Formats!.SequenceEqual(old.Formats!);

    public Pitch Normalize()
    {
        new Point(Lat, Lon).Validate();
        var formats = (Formats ?? [Size]).Distinct().Order().ToArray();
        Require(formats.Length > 0 && formats.All(IsFormat), "Sélectionne au moins un format valide.");
        Require(Price is > 0 and <= 10000, "Tarif invalide.");
        Require(Photo is "sea" or "night" or "sunset", "Illustration invalide.");
        Require(Opens is >= 0 and <= 1380 && Closes <= 1440 && Opens + 60 <= Closes &&
                Opens % 30 == 0 && Closes % 30 == 0, "Horaires invalides.");
        return this with
        {
            Formats = formats, Size = formats[0],
            Name = Fields.Text(Name, 60),
            Area = Fields.Text(Area, 60),
            Address = Fields.Text(Address, 180)
        };
    }
}
