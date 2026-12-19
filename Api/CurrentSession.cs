using Takwira.Domain;
using Takwira.Infrastructure;

namespace Takwira.Api;

public sealed class CurrentSession(IHttpContextAccessor accessor, Sessions sessions, IConfiguration config)
{
    private HttpContext Context => accessor.HttpContext!;
    private string CookieName => config.GetValue<bool>("Demo") ? "tk_demo" : "tk";
    private string? Token => Context.Request.Cookies[CookieName];
    public Account? User => sessions.Resolve(Token);
    public Account Required => User ?? throw new RuleException("Connecte-toi pour continuer.", Failure.Unauthenticated);

    public Account SignIn(Account user)
    {
        var token = sessions.Start(user, Token);
        Context.Response.Cookies.Append(CookieName, token, new CookieOptions
        {
            HttpOnly = true, SameSite = SameSiteMode.Lax, Path = "/", MaxAge = Sessions.Lifetime,
            Secure = Context.Request.IsHttps || config["SECURE_COOKIE"] == "1"
        });
        return user;
    }

    public void SignOut()
    {
        sessions.End(Token);
        Context.Response.Cookies.Delete(CookieName, new CookieOptions { Path = "/" });
    }
}
