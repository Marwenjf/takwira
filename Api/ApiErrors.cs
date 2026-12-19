using Takwira.Domain;

namespace Takwira.Api;

public sealed class ApiErrors(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var headers = context.Response.Headers;
        headers["X-Content-Type-Options"] = "nosniff";
        headers["Referrer-Policy"] = "no-referrer";
        headers["Content-Security-Policy"] = "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'";
        if (context.Request.Path.StartsWithSegments("/api"))
        {
            headers.CacheControl = "no-store";
            // This custom header requires a CORS preflight for cross-origin writes.
            if (!HttpMethods.IsGet(context.Request.Method) && context.Request.Headers["X-Takwira"] != "web")
            {
                context.Response.StatusCode = 403;
                await context.Response.WriteAsJsonAsync(new { error = "Requête refusée." });
                return;
            }
        }
        try { await next(context); }
        catch (RuleException ex)
        {
            context.Response.StatusCode = ex.Reason switch
            {
                Failure.Unauthenticated => 401,
                Failure.Forbidden => 403,
                Failure.Missing => 404,
                Failure.Conflict => 409,
                _ => 400
            };
            await context.Response.WriteAsJsonAsync(new { error = ex.Message });
        }
    }
}
