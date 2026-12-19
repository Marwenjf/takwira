using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Takwira.Domain;
using Xunit;

namespace Takwira.Tests;

public sealed class SessionTests
{
    [Fact]
    public async Task NormalModeDisablesShortcutsAndAcceptsRealLogins()
    {
        var directory = Path.Combine(Path.GetTempPath(), "takwira-" + Guid.NewGuid());
        var password = Guid.NewGuid().ToString();
        const string email = "manager@example.test";
        try
        {
            await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            {
                builder.UseSetting("Demo", "false");
                builder.UseSetting("DataDirectory", directory);
                builder.UseSetting("ADMIN_EMAIL", email);
                builder.UseSetting("ADMIN_PASSWORD", password);
            });
            using var client = factory.CreateClient();
            var input = new { email, password };
            var invalid = await client.PostAsJsonAsync("/api/auth/login", input);
            Assert.Equal(HttpStatusCode.Forbidden, invalid.StatusCode);
            client.DefaultRequestHeaders.Add("X-Takwira", "web");
            Assert.False((await client.PostAsync("/api/auth/demo/admin", null)).IsSuccessStatusCode);
            var signedIn = await client.PostAsJsonAsync("/api/auth/login", input);
            Assert.Equal(Roles.Admin, (await signedIn.Content.ReadFromJsonAsync<Account>())!.Role);
            (await client.GetAsync("/api/users")).EnsureSuccessStatusCode();
            (await client.PostAsync("/api/auth/logout", null)).EnsureSuccessStatusCode();
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/users")).StatusCode);
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (Directory.Exists(directory)) Directory.Delete(directory, true);
        }
    }
}
