using System.Net;
using System.Net.Http.Json;
using Takwira.Application;
using Takwira.Domain;
using Xunit;

namespace Takwira.Tests;

public sealed class BookingTests : IClassFixture<ApiFixture>
{
    private readonly ApiFixture app;
    private readonly Slot slot = new(DateOnly.FromDateTime(DateTime.UtcNow).AddDays(2), 1080, 90);
    public BookingTests(ApiFixture app) => this.app = app;

    [Fact]
    public async Task SamePitchOnlyOneReservationWins()
    {
        using var first = await app.As("player");
        using var second = await app.Register("player");
        var request = new Reservation(1, slot, 120);
        var replies = await Task.WhenAll(first.PostAsJsonAsync("/api/bookings", request),
            second.PostAsJsonAsync("/api/bookings", request));
        Assert.Single(replies, r => r.IsSuccessStatusCode);
        Assert.Single(replies, r => r.StatusCode == HttpStatusCode.Conflict);

        var winner = replies[0].IsSuccessStatusCode ? first : second;
        var loser = winner == first ? second : first;
        var receipt = await replies.Single(r => r.IsSuccessStatusCode).Content.ReadFromJsonAsync<Receipt>();
        var cancel = $"/api/bookings/{receipt!.Id}";
        var parallel = new Reservation(2, slot, 135);
        Assert.Equal(HttpStatusCode.Conflict, (await winner.PostAsJsonAsync("/api/bookings", parallel)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await loser.DeleteAsync(cancel)).StatusCode);
        using var owner = await app.As("owner");
        var block = new Reservation(1, slot with { Start = 1140, Duration = 60 }, 0);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostAsJsonAsync("/api/bookings/blocks", block)).StatusCode);
        var adjacent = block with { Slot = block.Slot with { Start = 1170 } };
        (await owner.PostAsJsonAsync("/api/bookings/blocks", adjacent)).EnsureSuccessStatusCode();
        (await winner.DeleteAsync(cancel)).EnsureSuccessStatusCode();
        (await loser.PostAsJsonAsync("/api/bookings", request)).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task ServerRejectsWrongPriceAndUnauthenticatedReservation()
    {
        using var player = await app.Register("player");
        using var guest = app.Browser();
        var wrong = new Reservation(2, slot, 0);
        Assert.Equal(HttpStatusCode.Conflict, (await player.PostAsJsonAsync("/api/bookings", wrong)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.PostAsJsonAsync("/api/bookings", wrong)).StatusCode);
    }

    [Fact]
    public async Task SearchUsesLocationAndKeepsFavoritesPrivate()
    {
        using var player = await app.Register("player");
        using var guest = app.Browser();
        var search = new Search(slot, null, new Point(35.839, 10.638), 3);
        (await player.PutAsJsonAsync("/api/pitches/6/favorite", new { on = true })).EnsureSuccessStatusCode();
        async Task<Offer> Find(HttpClient client)
        {
            var response = await client.PostAsJsonAsync("/api/pitches/search", search);
            return Assert.Single((await response.Content.ReadFromJsonAsync<Offer[]>())!);
        }
        var offer = await Find(player);
        Assert.Equal(112.5m, offer.Total);
        Assert.True(offer.Favorite);
        Assert.False((await Find(guest)).Favorite);
    }

    [Theory]
    [InlineData(1081, 60)]
    [InlineData(60, 45)]
    [InlineData(1350, 120)]
    public void InvalidSlotsAreRejected(int start, int duration)
    {
        var invalid = new Slot(slot.Day, start, duration);
        Assert.Throws<RuleException>(() => invalid.Validate(new MatchClock(slot.Day.AddDays(-1), 0)));
    }
}
