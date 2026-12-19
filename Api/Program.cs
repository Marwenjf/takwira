using System.Threading.RateLimiting;
using Takwira.Api;
using Takwira.Application;
using Takwira.Infrastructure;

var builder = WebApplication.CreateBuilder(args);
var demo = builder.Configuration.GetValue<bool>("Demo");
if (demo) builder.WebHost.UseUrls("http://127.0.0.1:5000");
var folder = Path.GetFullPath(builder.Configuration["DataDirectory"] ?? "data", builder.Environment.ContentRootPath);
Directory.CreateDirectory(folder);
var filename = Path.Combine(folder, demo ? "demo.sqlite" : "takwira.sqlite");
var services = builder.Services;
services.AddSingleton(TimeProvider.System);
services.AddSingleton<TunisClock>();
services.AddSingleton<IPasswords, Passwords>();
services.AddScoped(_ => new Database(filename));
services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<Database>());
services.AddScoped<IAccounts, Accounts>();
services.AddScoped<ICatalog, Catalog>();
services.AddScoped<ICalendar, CalendarStore>();
services.AddScoped<AccountService>();
services.AddScoped<PitchService>();
services.AddScoped<DiscoveryService>();
services.AddScoped<BookingService>();
services.AddScoped<IPitchReader>(sp => sp.GetRequiredService<ICatalog>());
services.AddScoped<IBookingReader>(sp => sp.GetRequiredService<ICalendar>());
services.AddScoped<MatchStore>();
services.AddScoped<IMatchInbox>(sp => sp.GetRequiredService<MatchStore>());
services.AddScoped<IMatchRequests>(sp => sp.GetRequiredService<MatchStore>());
services.AddScoped<IParticipationStore>(sp => sp.GetRequiredService<MatchStore>());
services.AddScoped<InboxService>();
services.AddScoped<ParticipationService>();
services.AddScoped<MatchService>();
services.AddScoped<Sessions>();
services.AddHttpContextAccessor();
services.AddScoped<CurrentSession>();
services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();
using (var scope = app.Services.CreateScope())
{
    var sp = scope.ServiceProvider;
    Bootstrap.Initialize(sp.GetRequiredService<Database>(), sp.GetRequiredService<IAccounts>(),
        sp.GetRequiredService<IPasswords>(), demo, builder.Configuration["ADMIN_EMAIL"],
        builder.Configuration["ADMIN_PASSWORD"]);
}

app.UseMiddleware<ApiErrors>();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRouting();
app.UseRateLimiter();
var api = app.MapGroup("/api");
api.MapAccounts(demo);
api.MapPitches();
api.MapBookings();
api.MapMatches();
app.MapFallbackToFile("index.html");
app.Run();

public partial class Program;
