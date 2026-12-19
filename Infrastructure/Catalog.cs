using Takwira.Application;
using Takwira.Domain;

namespace Takwira.Infrastructure;

public sealed class Catalog(Database db) : ICatalog
{
    private const string JoinOwner = " FROM pitches p JOIN users u ON u.id=p.owner ";
    private const string Live = " WHERE u.active=1 AND p.approved=1 AND p.visible=1 ";
    private const string Details = "SELECT p.*,u.name Manager,u.active " + JoinOwner;

    private List<Pitch> WithFormats(List<Pitch> pitches)
    {
        if (pitches.Count == 0) return pitches;
        var formats = db.All<(long Pitch, int Size)>(
            "SELECT pitch,size FROM pitch_formats WHERE pitch IN @ids ORDER BY size",
            new { ids = pitches.Select(p => p.Id).ToArray() }).ToLookup(f => f.Pitch, f => f.Size);
        return pitches.Select(p => p with
        {
            Formats = formats[p.Id].Append(p.Size).Distinct().Order().ToArray()
        }).ToList();
    }

    public Pitch Get(long id) => WithFormats(db.All<Pitch>(Details + "WHERE p.id=@id", new { id }))
        .SingleOrDefault() ?? throw Database.Missing();

    public IReadOnlyList<Pitch> Managed(long? owner) =>
        WithFormats(db.All<Pitch>(Details + "WHERE (@owner IS NULL OR p.owner=@owner) ORDER BY p.id DESC", new { owner }));

    public IEnumerable<Pitch> Available(Slot slot) =>
        WithFormats(db.All<Pitch>("SELECT p.*" + JoinOwner + Live + """
            AND p.opens<=@Start AND p.closes>=@End AND NOT EXISTS (
                SELECT 1 FROM bookings b WHERE b.pitch=p.id AND b.canceled=0
                AND b.day=@day AND b.start<@End AND b.end>@Start
            )
            """, new { day = slot.Day.ToString("yyyy-MM-dd"), slot.Start, slot.End }));

    public IEnumerable<Pitch> Centers() =>
        db.All<Pitch>("SELECT area,avg(lat) Lat,avg(lon) Lon" + JoinOwner + Live + "GROUP BY area");

    public HashSet<long> Favorites(long uid) =>
        db.All<long>("SELECT pitch FROM favorites WHERE uid=@uid", new { uid }).ToHashSet();

    public void SetFavorite(long uid, long id, bool on) =>
        db.Execute(on ? "INSERT OR IGNORE INTO favorites(uid,pitch) VALUES(@uid,@id)"
            : "DELETE FROM favorites WHERE uid=@uid AND pitch=@id", new { uid, id });

    public long Save(Pitch pitch)
    {
        var id = pitch.Id;
        if (id == 0)
            id = db.Insert("""
                INSERT INTO pitches(owner,name,area,address,lat,lon,size,price,opens,closes,photo)
                VALUES(@Owner,@Name,@Area,@Address,@Lat,@Lon,@Size,@Price,@Opens,@Closes,@Photo)
                """, pitch);

        else db.Execute("""
            UPDATE pitches SET name=@Name, area=@Area, address=@Address, lat=@Lat, lon=@Lon, size=@Size,
                price=@Price, opens=@Opens, closes=@Closes, photo=@Photo, approved=@Approved
            WHERE id=@Id AND owner=@Owner
            """, pitch);
        db.Execute("DELETE FROM pitch_formats WHERE pitch=@id", new { id });
        foreach (var size in pitch.Formats!)
            db.Execute("INSERT INTO pitch_formats VALUES(@id,@size)", new { id, size });
        return id;
    }

    public void SetApproval(long id, bool on)
    {
        if (db.Execute("UPDATE pitches SET approved=@on WHERE id=@id", new { id, on }) != 1)
            throw Database.Missing();
    }

    public void SetVisibility(long id, bool on) =>
        db.Execute("UPDATE pitches SET visible=@on WHERE id=@id", new { id, on });
}
