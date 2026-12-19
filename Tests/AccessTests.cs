using System.Net;
using System.Net.Http.Json;
using Takwira.Domain;
using Xunit;

namespace Takwira.Tests;

public sealed class AccessTests : IClassFixture<ApiFixture>
{
    private readonly ApiFixture app;
    public AccessTests(ApiFixture app) => this.app = app;

    [Fact]
    public async Task OnlyAdminApprovesAndOnlyOwnerEdits()
    {
        using var owner = await app.Register("owner");
        using var stranger = await app.As("owner");
        using var admin = await app.As("admin");
        var draft = new Pitch
        {
            Name = "Parc", Area = "Douz", Address = "Centre", Lat = 33.45, Lon = 9.02,
            Price = 80, Size = 5, Photo = "night", Opens = 480, Closes = 1380, Approved = true
        };
        var response = await owner.PostAsJsonAsync("/api/pitches", draft);
        var id = await response.Content.ReadFromJsonAsync<long>();
        var path = $"/api/pitches/{id}";
        async Task<Pitch> Mine() => Assert.Single((await owner.GetFromJsonAsync<Pitch[]>("/api/pitches"))!);
        Assert.False((await Mine()).Approved);
        Assert.Equal(HttpStatusCode.Forbidden, (await stranger.PutAsJsonAsync(path, draft)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await owner.PutAsJsonAsync(path + "/approval", new { on = true })).StatusCode);
        (await admin.PutAsJsonAsync(path + "/approval", new { on = true })).EnsureSuccessStatusCode();
        Assert.True((await Mine()).Published);
        (await owner.PutAsJsonAsync(path, draft with { Name = "Arena" })).EnsureSuccessStatusCode();
        Assert.False((await Mine()).Published);
    }

    [Fact]
    public async Task SuspensionRevokesSessionsAndRegistrationCannotCreateAdmins()
    {
        using var admin = await app.As("admin");
        using var player = await app.As("player");
        var profile = (await admin.GetFromJsonAsync<Account[]>("/api/users"))!.Single(x => x.Name == "Yassine");
        var url = $"/api/users/{profile.Id}/access";
        Assert.Equal(HttpStatusCode.Forbidden, (await player.GetAsync("/api/users")).StatusCode);
        (await admin.PutAsJsonAsync(url, new { on = false })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await player.GetAsync("/api/bookings")).StatusCode);
        (await admin.PutAsJsonAsync(url, new { on = true })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await player.GetAsync("/api/bookings")).StatusCode);
        var invalid = new { name = "Test", email = "a@example.test", password = "test-admin", role = "admin" };
        Assert.Equal(HttpStatusCode.BadRequest, (await player.PostAsJsonAsync("/api/auth/register", invalid)).StatusCode);
    }
}
