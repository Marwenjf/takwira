using Takwira.Application;
using Takwira.Domain;

namespace Takwira.Api;

public sealed record Toggle(bool On);
public sealed record Residence(string? Home);

public static class Endpoints
{
    public static void MapAccounts(this RouteGroupBuilder api, bool demo)
    {
        api.MapGet("/session", (CurrentSession session, DiscoveryService discovery, TunisClock clock) =>
            new { Me = session.User, Demo = demo, Areas = discovery.Areas().Keys.Order(), Now = clock.Now });

        var auth = api.MapGroup("/auth").RequireRateLimiting("auth");
        auth.MapPost("/register", (Registration input, AccountService service, CurrentSession session) =>
            session.SignIn(service.Register(input)));
        auth.MapPost("/login", (Login input, AccountService service, CurrentSession session) =>
            session.SignIn(service.Authenticate(input)));
        if (demo)
        {
            auth.MapPost("/demo/{role}", (string role, IAccounts users, CurrentSession session) =>
            {
                RuleException.Require(role is Roles.Admin or Roles.Owner or Roles.Player or "teammate", "Profil invalide.");
                return session.SignIn(users.Find(role + "@example.test") ??
                    throw new RuleException("Profil de démo absent."));
            });
        }

        api.MapPost("/auth/logout", (CurrentSession session) => session.SignOut());
        api.MapPut("/me/home", (Residence input, AccountService service, CurrentSession session) =>
            service.SetHome(session.Required, input.Home));
        api.MapGet("/users", (AccountService service, CurrentSession session) => service.List(session.Required));
        api.MapPut("/users/{id:long}/access", (long id, Toggle input, AccountService service, CurrentSession session) =>
            service.SetAccess(session.Required, id, input.On));
    }

    public static void MapPitches(this RouteGroupBuilder api)
    {
        var pitches = api.MapGroup("/pitches");
        pitches.MapPost("/search", (Search input, DiscoveryService service, CurrentSession session) =>
            service.Find(session.User, input));
        pitches.MapGet("/", (PitchService service, CurrentSession session) => service.List(session.Required));
        pitches.MapPost("/", (Pitch input, PitchService service, CurrentSession session) =>
            service.Save(session.Required, 0, input));
        pitches.MapPut("/{id:long:min(1)}", (long id, Pitch input, PitchService service, CurrentSession session) =>
            service.Save(session.Required, id, input));
        pitches.MapPut("/{id:long}/visibility", (long id, Toggle input, PitchService service, CurrentSession session) =>
            service.Show(session.Required, id, input.On));
        pitches.MapPut("/{id:long}/approval", (long id, Toggle input, PitchService service, CurrentSession session) =>
            service.Publish(session.Required, id, input.On));
        pitches.MapPut("/{id:long}/favorite", (long id, Toggle input, PitchService service, CurrentSession session) =>
            service.Favorite(session.Required, id, input.On));
    }

    public static void MapBookings(this RouteGroupBuilder api)
    {
        var bookings = api.MapGroup("/bookings");
        bookings.MapGet("/", (BookingService service, CurrentSession session) => service.List(session.Required));
        bookings.MapPost("/", (Reservation input, BookingService service, CurrentSession session) =>
            service.Reserve(session.Required, input, block: false));
        bookings.MapPost("/blocks", (Reservation input, BookingService service, CurrentSession session) =>
            service.Reserve(session.Required, input, block: true));
        bookings.MapDelete("/{id:long}", (long id, BookingService service, CurrentSession session) =>
            service.Cancel(session.Required, id));
    }

    public static void MapMatches(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/matches");
        group.MapGet("/", (MatchService service, CurrentSession session) => service.Inbox(session.Required));
        group.MapGet("/preferences", (MatchService service, CurrentSession session) =>
            service.Preferences(session.Required));
        group.MapPut("/preferences", (MatchPreferences options, MatchService service, CurrentSession session) =>
            service.Configure(session.Required, options));
        group.MapPost("/{id:long}/request", (long id, RequestPlayers input, MatchService service, CurrentSession session) =>
            service.Open(session.Required, id, input.Needed));
        group.MapDelete("/{id:long}/request", (long id, MatchService service, CurrentSession session) =>
            service.Close(session.Required, id));
        group.MapPut("/{id:long}/read", (long id, MatchService service, CurrentSession session) =>
            service.Read(session.Required, id));
        group.MapPut("/{id:long}/participation", (long id, Toggle input, MatchService service, CurrentSession session) =>
            service.Participate(session.Required, id, input.On));
    }
}
