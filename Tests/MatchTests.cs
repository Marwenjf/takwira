using System.Net;
using System.Net.Http.Json;
using Takwira.Application;
using Takwira.Domain;
using Microsoft.Extensions.DependencyInjection;
using Takwira.Infrastructure;
using Xunit;

namespace Takwira.Tests;

public sealed class MatchTests : IDisposable
{
    private readonly ApiFixture app = new();
    private readonly Slot slot = new(DateOnly.FromDateTime(DateTime.UtcNow).AddDays(3), 1080, 90);
    public void Dispose() => app.Dispose();

    private async Task<HttpClient> Player(string home = "La Marsa")
    {
        var player = await app.Register("player");
        (await player.PutAsJsonAsync("/api/me/home", new { home })).EnsureSuccessStatusCode();
        return player;
    }

    private async Task<long> Book(HttpClient user, int size = 7)
    {
        var response = await user.PostAsJsonAsync("/api/bookings", new Reservation(1, slot, 120, size));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<Receipt>())!.Id;
    }

    private static async Task<Invitation[]> Inbox(HttpClient user) =>
        (await user.GetFromJsonAsync<Invitation[]>("/api/matches"))!;

    private static Task<HttpResponseMessage> Join(HttpClient user, long id, bool on = true) =>
        user.PutAsJsonAsync($"/api/matches/{id}/participation", new { on });

    [Fact]
    public async Task TargetsOnlyAvailablePlayersAndDeduplicates()
    {
        using var host = await app.As("player");
        using var local = await Player();
        using var fan = await Player("Douz");
        using var remote = await Player("Douz");
        using var muted = await Player();
        using var wrongFormat = await Player();
        using var busy = await Player();
        using var subscriber = await Player("");
        using var owner = await app.As("owner");
        foreach (var user in new[] { local, fan })
            (await user.PutAsJsonAsync("/api/pitches/1/favorite", new { on = true })).EnsureSuccessStatusCode();
        (await busy.PostAsJsonAsync("/api/bookings", new Reservation(2, slot, 135))).EnsureSuccessStatusCode();
        const string prefs = "/api/matches/preferences";
        (await muted.PutAsJsonAsync(prefs, new MatchPreferences(false, 0))).EnsureSuccessStatusCode();
        (await wrongFormat.PutAsJsonAsync(prefs, new MatchPreferences(true, 8))).EnsureSuccessStatusCode();
        (await subscriber.PutAsJsonAsync(prefs, new MatchPreferences(true, 7))).EnsureSuccessStatusCode();
        var id = await Book(host);
        var path = $"/api/matches/{id}/request";
        Assert.Equal(HttpStatusCode.Forbidden, (await local.PostAsJsonAsync(path, new { needed = 2 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await host.PostAsJsonAsync(path, new { needed = 7 })).StatusCode);
        (await host.PostAsJsonAsync(path, new { needed = 2 })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await host.PostAsJsonAsync(path, new { needed = 1 })).StatusCode);
        foreach (var user in new[] { host, remote, muted, busy, wrongFormat })
            Assert.Empty(await Inbox(user));
        Assert.Equal(HttpStatusCode.Forbidden, (await owner.GetAsync("/api/matches")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Join(remote, id)).StatusCode);
        Assert.Equal("format", Assert.Single(await Inbox(subscriber)).Reason);
        Assert.Equal("favorite", Assert.Single(await Inbox(fan)).Reason);
        var alert = Assert.Single(await Inbox(local));
        Assert.True(alert.Unread);
        Assert.Equal(7, alert.Size);
        Assert.Equal(2, alert.Remaining);
        (await local.PutAsync($"/api/matches/{id}/read", null)).EnsureSuccessStatusCode();
        Assert.False(Assert.Single(await Inbox(local)).Unread);
        Assert.True(Assert.Single(await Inbox(fan)).Unread);
    }

    [Fact]
    public async Task LastPlaceIsAtomicAndCancellationNotifiesTeammates()
    {
        using var host = await app.As("player");
        using var a = await Player();
        using var b = await Player();
        var id = await Book(host, 11);
        (await host.PostAsJsonAsync($"/api/matches/{id}/request", new { needed = 1 })).EnsureSuccessStatusCode();
        var results = await Task.WhenAll(Join(a, id), Join(b, id));
        Assert.Single(results, r => r.IsSuccessStatusCode);
        Assert.Single(results, r => r.StatusCode == HttpStatusCode.Conflict);
        var winner = results[0].IsSuccessStatusCode ? a : b;
        var loser = a == winner ? b : a;
        Assert.Empty(await Inbox(loser));
        Assert.True(Assert.Single(await Inbox(winner)).Joined);
        Assert.Equal(HttpStatusCode.Conflict, (await Join(winner, id)).StatusCode);
        var overlap = await winner.PostAsJsonAsync("/api/bookings", new Reservation(2, slot, 135));
        Assert.Equal(HttpStatusCode.Conflict, overlap.StatusCode);
        (await Join(winner, id, false)).EnsureSuccessStatusCode();
        Assert.Equal(1, Assert.Single(await Inbox(loser)).Remaining);
        (await Join(loser, id)).EnsureSuccessStatusCode();
        var booking = Assert.Single((await host.GetFromJsonAsync<Booking[]>("/api/bookings"))!);
        Assert.Equal("Test", Assert.Single(booking.Teammates));
        (await host.DeleteAsync($"/api/bookings/{id}")).EnsureSuccessStatusCode();
        var canceled = Assert.Single(await Inbox(loser));
        Assert.True(canceled.Canceled && canceled.Unread);
        Assert.Empty(await Inbox(winner));
        Assert.Equal(HttpStatusCode.Conflict, (await Join(winner, id)).StatusCode);
        await Book(loser);
    }

    [Fact]
    public async Task RechecksAvailabilityAndHonorsClosedRequests()
    {
        using var host = await app.As("player");
        using var local = await Player();
        using var other = await Player();
        var unsupported = await host.PostAsJsonAsync("/api/bookings", new Reservation(2, slot, 135, 11));
        Assert.Equal(HttpStatusCode.BadRequest, unsupported.StatusCode);
        var id = await Book(host, 8);
        var path = $"/api/matches/{id}/request";
        (await host.PostAsJsonAsync(path, new { needed = 3 })).EnsureSuccessStatusCode();
        (await local.PostAsJsonAsync("/api/bookings", new Reservation(2, slot, 135))).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await Join(local, id)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await other.DeleteAsync(path)).StatusCode);
        (await host.DeleteAsync(path)).EnsureSuccessStatusCode();
        Assert.Empty(await Inbox(other));
        Assert.Equal(HttpStatusCode.Conflict, (await Join(other, id)).StatusCode);
    }

    [Fact]
    public async Task PastMatchesQualifyByPitchAreaOrFormatButNotIfCanceled()
    {
        using var host = await app.As("player");
        using var pastPitch = await Player("");
        using var pastArea = await Player("");
        using var pastFormat = await Player("");
        using var canceled = await Player("");
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<Database>();
        async Task PriorMatch(HttpClient client, int pitch, int size, bool cancel = false)
        {
            var me = (await client.GetFromJsonAsync<System.Text.Json.JsonElement>("/api/session"))
                .GetProperty("me").GetProperty("id").GetInt64();
            var id = db.Insert("""
                INSERT INTO bookings(player,pitch,day,start,end,total,canceled)
                VALUES(@me,@pitch,'2020-01-01',@start,@end,80,@cancel)
                """, new { me, pitch, cancel, start = cancel ? 960 : 900, end = cancel ? 1020 : 960 });
            db.Execute("INSERT INTO matches(booking,size) VALUES(@id,@size)", new { id, size });
        }
        await PriorMatch(pastPitch, 1, 6);
        await PriorMatch(pastArea, 3, 5);
        await PriorMatch(pastFormat, 4, 7);
        await PriorMatch(canceled, 4, 7, true);
        var id = await Book(host);
        (await host.PostAsJsonAsync($"/api/matches/{id}/request", new { needed = 2 })).EnsureSuccessStatusCode();
        Assert.Equal("pitch", Assert.Single(await Inbox(pastPitch)).Reason);
        Assert.Equal("area", Assert.Single(await Inbox(pastArea)).Reason);
        Assert.Equal("history", Assert.Single(await Inbox(pastFormat)).Reason);
        Assert.Empty(await Inbox(canceled));
    }

    [Fact]
    public async Task EmptyAudienceCanRetryAndFormatChangesAreProtected()
    {
        using var host = await app.As("player");
        using var owner = await app.As("owner");
        using var nour = await app.As("teammate");
        (await nour.PutAsJsonAsync("/api/matches/preferences", new MatchPreferences(false, 0))).EnsureSuccessStatusCode();
        var id = await Book(host, 6);
        var request = $"/api/matches/{id}/request";
        Assert.Equal(HttpStatusCode.Conflict, (await host.PostAsJsonAsync(request, new { needed = 2 })).StatusCode);
        using var player = await Player();
        (await host.PostAsJsonAsync(request, new { needed = 2 })).EnsureSuccessStatusCode();
        Assert.Single(await Inbox(player));
        var pitch = (await owner.GetFromJsonAsync<Pitch[]>("/api/pitches"))!.Single(p => p.Id == 1);
        var change = pitch with { Formats = [6, 7, 8, 11] };
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PutAsJsonAsync("/api/pitches/1", change)).StatusCode);
        (await host.DeleteAsync($"/api/bookings/{id}")).EnsureSuccessStatusCode();
        (await owner.PutAsJsonAsync("/api/pitches/1", change)).EnsureSuccessStatusCode();
        var updated = (await owner.GetFromJsonAsync<Pitch[]>("/api/pitches"))!.Single(p => p.Id == 1);
        Assert.Equal(change.Formats, updated.Formats);
        Assert.False(updated.Approved);
    }
}
