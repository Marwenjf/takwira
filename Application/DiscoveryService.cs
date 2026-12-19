using Takwira.Domain;
using static Takwira.Domain.RuleException;

namespace Takwira.Application;

public sealed class DiscoveryService(ICatalog catalog, TunisClock clock)
{
    public Dictionary<string, Point> Areas()
    {
        var centers = new Dictionary<string, Point>(StringComparer.OrdinalIgnoreCase)
        {
            ["La Marsa"] = new(36.878, 10.325),
            ["Carthage"] = new(36.855, 10.324),
            ["La Goulette"] = new(36.818, 10.305),
            ["Le Kram"] = new(36.835, 10.316),
            ["Les Berges du Lac"] = new(36.839, 10.246),
            ["Tunis Médina"] = new(36.798, 10.171),
            ["Ariana Ville"] = new(36.862, 10.195),
            ["La Soukra"] = new(36.88, 10.255),
            ["Raoued"] = new(36.915, 10.177),
            ["El Menzah"] = new(36.839, 10.178),
            ["El Omrane"] = new(36.821, 10.158),
            ["Bardo"] = new(36.809, 10.138),
            ["Manouba"] = new(36.811, 10.095),
            ["Ben Arous"] = new(36.754, 10.218),
            ["Radès"] = new(36.77, 10.275),
            ["Mégrine"] = new(36.77, 10.236),
            ["Sousse Médina"] = new(35.827, 10.638),
            ["Sfax Ville"] = new(34.74, 10.761),
            ["Nabeul"] = new(36.452, 10.734),
            ["Hammamet"] = new(36.4, 10.615),
            ["Bizerte Nord"] = new(37.277, 9.873),
            ["Monastir"] = new(35.77, 10.825),
        };
        foreach (var p in catalog.Centers())
            centers.TryAdd(p.Area, new(p.Lat, p.Lon));
        return centers;
    }

    public IReadOnlyList<Offer> Find(Account? actor, Search request)
    {
        var slot = request.Slot ?? throw new RuleException("Créneau requis.");
        slot.Validate(clock.Now);
        Require(request.Radius is 3 or 5 or 10 or 20 or 50, "Rayon invalide.");
        var origin = request.Gps;
        origin?.Validate();
        if (origin == null && !string.IsNullOrEmpty(request.Area))
            Require(Areas().TryGetValue(request.Area, out origin), "Délégation inconnue.");

        HashSet<long> favorites = actor is null ? [] : catalog.Favorites(actor.Id);
        return catalog.Available(slot)
            .Select(p => new Offer(p, slot.Cost(p.Price), origin?.DistanceTo(new(p.Lat, p.Lon)),
                favorites.Contains(p.Id)))
            .Where(item => item.Distance == null || item.Distance <= request.Radius)
            .OrderBy(item => item.Distance).ThenBy(item => item.Pitch.Id).ToList();
    }
}
