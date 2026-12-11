using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PolyTrade.Data;
using PolyTrade.Tenancy;

namespace PolyTrade.Controllers;

/// <summary>
/// Platform endpoints that need no login. There is no public sign-up:
/// only the super user onboards customers (see SuperAdminController).
/// </summary>
[ApiController]
[Route("api/platform")]
public class PlatformController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly PlatformOptions _p;

    public PlatformController(AppDbContext db, IOptions<PlatformOptions> p) { _db = db; _p = p.Value; }

    /// <summary>
    /// Caddy "on_demand_tls ask" endpoint: returns 200 only for hosts we serve,
    /// so HTTPS certificates are issued automatically for customer sub-domains and verified custom domains.
    /// </summary>
    [HttpGet("tls-check")]
    public async Task<IActionResult> TlsCheck(string domain)
    {
        var d = (domain ?? "").Trim().ToLowerInvariant().TrimEnd('.');
        var bare = d.StartsWith("www.") ? d[4..] : d;
        var root = _p.Domain.ToLowerInvariant();
        if (bare == root) return Ok();
        if (bare.EndsWith("." + root))
        {
            var slug = bare[..^(root.Length + 1)];
            return await _db.Tenants.AnyAsync(t => t.Slug == slug) ? Ok() : NotFound();
        }
        return await _db.Tenants.AnyAsync(t => t.CustomDomainVerified && t.CustomDomain == bare) ? Ok() : NotFound();
    }
}
