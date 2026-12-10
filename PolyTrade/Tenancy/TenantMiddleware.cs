using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using PolyTrade.Data;
using PolyTrade.Models;

namespace PolyTrade.Tenancy;

/// <summary>
/// Works out which trader's website a request is for, from the Host header:
///   yourplatform.com / localhost      -> platform (marketing, signup, super admin)
///   acme.yourplatform.com             -> tenant "acme"
///   www.acmepolymers.com (verified)   -> tenant that owns that custom domain
/// On localhost you can preview a trader site with ?site=acme (remembered in a cookie).
/// </summary>
public class TenantMiddleware
{
    public const string SiteCookie = "pt_site";
    private readonly RequestDelegate _next;

    public TenantMiddleware(RequestDelegate next) => _next = next;

    public static void Invalidate(IMemoryCache cache, Tenant t)
    {
        cache.Remove("slug:" + t.Slug);
        if (!string.IsNullOrEmpty(t.CustomDomain)) cache.Remove("dom:" + t.CustomDomain);
    }

    public async Task InvokeAsync(HttpContext http, TenantContext ctx, IOptions<PlatformOptions> opt,
        IMemoryCache cache, IServiceScopeFactory scopes)
    {
        var o = opt.Value;
        var host = http.Request.Host.Host.ToLowerInvariant().TrimEnd('.');
        ctx.Host = host;
        var platformDomain = o.Domain.ToLowerInvariant();

        string? slug = null, domain = null;
        bool isPlatformHost = host == platformDomain || host == "www." + platformDomain
                              || o.PlatformHosts.Contains(host, StringComparer.OrdinalIgnoreCase);

        if (isPlatformHost)
        {
            // Local preview of a trader site: http://localhost:5000/?site=acme
            var q = http.Request.Query["site"].ToString();
            if (q == "-") { http.Response.Cookies.Delete(SiteCookie); }
            else if (!string.IsNullOrEmpty(q))
            {
                slug = q.ToLowerInvariant();
                http.Response.Cookies.Append(SiteCookie, slug, new CookieOptions { HttpOnly = true, SameSite = SameSiteMode.Lax });
            }
            else if (http.Request.Cookies.TryGetValue(SiteCookie, out var c) && !string.IsNullOrEmpty(c)) slug = c;
        }
        else if (host.EndsWith("." + platformDomain))
        {
            slug = host[..^(platformDomain.Length + 1)];
            if (slug.StartsWith("www.")) slug = slug[4..];
        }
        else
        {
            domain = host.StartsWith("www.") ? host[4..] : host;
        }

        if (slug == null && domain == null)
        {
            ctx.Mode = SiteMode.Platform;
        }
        else
        {
            var key = slug != null ? "slug:" + slug : "dom:" + domain;
            var tenantId = await cache.GetOrCreateAsync(key, async e =>
            {
                e.AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(60);
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                return slug != null
                    ? await db.Tenants.Where(t => t.Slug == slug).Select(t => (int?)t.Id).FirstOrDefaultAsync()
                    : await db.Tenants.Where(t => t.CustomDomainVerified && t.CustomDomain == domain).Select(t => (int?)t.Id).FirstOrDefaultAsync();
            });

            if (tenantId == null)
            {
                ctx.Mode = SiteMode.Unknown;
                if (isPlatformHost) http.Response.Cookies.Delete(SiteCookie);
            }
            else
            {
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                ctx.Tenant = await db.Tenants.AsNoTracking().Include(t => t.Plan).FirstAsync(t => t.Id == tenantId);
                ctx.Mode = SiteMode.Tenant;
            }
        }

        await _next(http);
    }
}
