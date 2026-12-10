using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PolyTrade.Data;
using PolyTrade.Models;
using PolyTrade.Services;
using PolyTrade.Tenancy;

namespace PolyTrade.Controllers;

/// <summary>Your SaaS marketing site: pricing, self sign-up, and the TLS check used by Caddy.</summary>
[ApiController]
[Route("api/platform")]
public class PlatformController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly PlatformOptions _p;
    private readonly EmailService _email;

    public PlatformController(AppDbContext db, IOptions<PlatformOptions> p, EmailService email) { _db = db; _p = p.Value; _email = email; }

    [HttpGet("plans")]
    public async Task<IActionResult> Plans() =>
        Ok(await _db.Plans.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.SortOrder).ThenBy(p => p.PriceYearly).ToListAsync());

    [HttpGet("check-slug")]
    public async Task<IActionResult> CheckSlug(string slug)
    {
        slug = (slug ?? "").Trim().ToLowerInvariant();
        var ok = Helpers.IsValidSubdomain(slug) && !await _db.Tenants.AnyAsync(t => t.Slug == slug);
        return Ok(new { available = ok });
    }

    public record SignupIn(string CompanyName, string Slug, string Name, string Email, string? Phone, string Password, int? PlanId);

    [HttpPost("signup")]
    [EnableRateLimiting("forms")]
    public async Task<IActionResult> Signup(SignupIn input)
    {
        var slug = (input.Slug ?? "").Trim().ToLowerInvariant();
        var email = (input.Email ?? "").Trim().ToLowerInvariant();
        var company = Helpers.Clean(input.CompanyName, 150);
        if (company == null) return BadRequest(new { error = "Company name is required." });
        if (!Helpers.IsValidSubdomain(slug)) return BadRequest(new { error = "Web address must be 3-40 letters, numbers or hyphens." });
        if (await _db.Tenants.AnyAsync(t => t.Slug == slug)) return BadRequest(new { error = "That web address is already taken." });
        if (!System.Net.Mail.MailAddress.TryCreate(email, out _)) return BadRequest(new { error = "Please enter a valid email." });
        if ((input.Password ?? "").Length < 8) return BadRequest(new { error = "Password must be at least 8 characters." });

        var plan = await _db.Plans.FirstOrDefaultAsync(p => p.Id == input.PlanId && p.IsActive)
                   ?? await _db.Plans.Where(p => p.IsActive).OrderBy(p => p.PriceYearly).FirstAsync();

        var t = await TenantFactory.CreateAsync(_db, company, slug, Helpers.Clean(input.Name, 100) ?? company, email,
            Helpers.Clean(input.Phone, 40), input.Password!, plan, DateTime.UtcNow.AddDays(_p.TrialDays), isTrial: true);

        var url = _p.SiteUrl(t);
        _email.SendInBackground(email, $"Your website {url} is ready",
            $"Hello,\n\nYour {_p.Name} website is live with a {_p.TrialDays}-day free trial.\n\nWebsite: {url}\nAdmin panel: {url}/admin\nLogin: {email}\n\nThank you!");
        if (!string.IsNullOrEmpty(_p.SupportEmail))
            _email.SendInBackground(_p.SupportEmail, $"New sign-up: {company}", $"{company} ({slug}) signed up. Owner: {email} {input.Phone}");

        return Ok(new { url, adminUrl = url + "/admin", trialEnds = t.SubscriptionEndsAt });
    }

    /// <summary>
    /// Caddy "on_demand_tls ask" endpoint: returns 200 only for hosts we serve,
    /// so HTTPS certificates are issued automatically for verified custom domains.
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
