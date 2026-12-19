using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Takwira.Tests;

public sealed class ApiFixture : WebApplicationFactory<Program>
{
    private readonly string directory = Path.Combine(Path.GetTempPath(), "takwira-" + Guid.NewGuid());

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Demo", "true");
        builder.UseSetting("DataDirectory", directory);
    }

    public HttpClient Browser()
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Add("X-Takwira", "web");
        return client;
    }

    public async Task<HttpClient> As(string role)
    {
        var client = Browser();
        (await client.PostAsync("/api/auth/demo/" + role, null)).EnsureSuccessStatusCode();
        return client;
    }

    public async Task<HttpClient> Register(string role)
    {
        var client = Browser();
        var data = new { role, name = "Test", email = Guid.NewGuid() + "@example.test", password = "only-for-tests" };
        (await client.PostAsJsonAsync("/api/auth/register", data)).EnsureSuccessStatusCode();
        return client;
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing && Directory.Exists(directory))
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            Directory.Delete(directory, true);
        }
    }
}
