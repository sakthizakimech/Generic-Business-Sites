using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using PolyTrade.Data;
using PolyTrade.Models;
using PolyTrade.Services;
using PolyTrade.Tenancy;

namespace PolyTrade.Controllers;

/// <summary>For you, the platform owner: manage traders, subscriptions, payments and plans.</summary>
[ApiController]
[Authorize(Policy = Policies.SuperAdmin)]
[Route("api/super")]
public class SuperAdminController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly PlatformOptions _p;
    private readonly IMemoryCache _cache;

    public SuperAdminController(AppDbContext db, IOptions<PlatformOptions> p, IMemoryCache cache) { _db = db; _p = p.Value; _cache = cache; }

    [HttpGet("stats")]
    public async Task<IActionResult> Stats()
    {
        var now = DateTime.UtcNow;
        var yearStart = new DateTime(now.Year, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var tenants = await _db.Tenants.AsNoTracking().ToListAsync();
        var payments = await _db.SubscriptionPayments.AsNoTracking().Where(s => s.Method != "Trial").ToListAsync();
        return Ok(new
        {
            tenants = tenants.Count,
            active = tenants.Count(t => !t.IsSuspended && t.SubscriptionEndsAt >= now && !t.IsTrial),
            trials = tenants.Count(t => t.IsTrial && t.SubscriptionEndsAt >= now),
            expired = tenants.Count(t => t.SubscriptionEndsAt < now),
            suspended = tenants.Count(t => t.IsSuspended),
            expiringIn30 = tenants.Where(t => t.SubscriptionEndsAt >= now && t.SubscriptionEndsAt < now.AddDays(30))
                .OrderBy(t => t.SubscriptionEndsAt).Select(t => new { t.Id, t.Name, t.Slug, t.SubscriptionEndsAt, t.IsTrial }),
            revenueThisYear = payments.Where(p => p.CreatedAt >= yearStart).Sum(p => p.Amount),
            revenueTotal = payments.Sum(p => p.Amount),
            recentPayments = await _db.SubscriptionPayments.AsNoTracking().Where(s => s.Method != "Trial").OrderByDescending(s => s.CreatedAt).Take(8)
                .Join(_db.Tenants, s => s.TenantId, t => t.Id, (s, t) => new { s.Id, tenant = t.Name, s.Amount, s.Currency, s.Method, s.CreatedAt })
                .ToListAsync(),
        });
    }

    [HttpGet("tenants")]
    public async Task<IActionResult> Tenants(string? search, string? status)
    {
        var now = DateTime.UtcNow;
        var q = _db.Tenants.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.ToLower();
            q = q.Where(t => t.Name.ToLower().Contains(s) || t.Slug.Contains(s) || t.OwnerEmail.Contains(s) || (t.CustomDomain ?? "").Contains(s));
        }
        q = status switch
        {
            "active" => q.Where(t => !t.IsSuspended && t.SubscriptionEndsAt >= now && !t.IsTrial),
            "trial" => q.Where(t => t.IsTrial && t.SubscriptionEndsAt >= now),
            "expired" => q.Where(t => t.SubscriptionEndsAt < now),
            "suspended" => q.Where(t => t.IsSuspended),
            _ => q
        };
        var list = await q.OrderByDescending(t => t.CreatedAt).Select(t => new
        {
            t.Id, t.Name, t.Slug, t.OwnerEmail, t.OwnerPhone, plan = t.Plan!.Name, t.PlanId, t.SubscriptionEndsAt, t.IsTrial, t.IsSuspended,
            t.CustomDomain, t.CustomDomainVerified, t.CreatedAt,
            products = _db.Products.IgnoreQueryFilters().Count(p => p.TenantId == t.Id),
            enquiries = _db.Enquiries.IgnoreQueryFilters().Count(e => e.TenantId == t.Id),
        }).ToListAsync();
        return Ok(list.Select(t => new { t, url = $"{_p.PublicScheme}://{(t.CustomDomainVerified ? "www." + t.CustomDomain : t.Slug + "." + _p.Domain + _p.PublicPortSuffix)}" })
            .Select(x => new
            {
                x.t.Id, x.t.Name, x.t.Slug, x.t.OwnerEmail, x.t.OwnerPhone, x.t.plan, x.t.PlanId, x.t.SubscriptionEndsAt, x.t.IsTrial, x.t.IsSuspended,
                x.t.CustomDomain, x.t.CustomDomainVerified, x.t.CreatedAt, x.t.products, x.t.enquiries, x.url
            }));
    }

    public record CreateTenantIn(string CompanyName, string Slug, string OwnerName, string Email, string? Phone, string Password,
        int PlanId, int Years, bool Trial, decimal? Amount, string? Reference,
        string? CustomDomain, bool DomainVerified, string? Address, string? GstNo, string? WhatsApp);

    [HttpPost("tenants")]
    public async Task<IActionResult> CreateTenant(CreateTenantIn input)
    {
        var slug = (input.Slug ?? "").Trim().ToLowerInvariant();
        var email = (input.Email ?? "").Trim().ToLowerInvariant();
        if (Helpers.Clean(input.CompanyName) == null) return BadRequest(new { error = "Company name is required." });
        if (!Helpers.IsValidSubdomain(slug)) return BadRequest(new { error = "Sub-domain must be 3-40 letters, numbers or hyphens." });
        if (await _db.Tenants.AnyAsync(t => t.Slug == slug)) return BadRequest(new { error = "Sub-domain already taken." });
        if (!System.Net.Mail.MailAddress.TryCreate(email, out _)) return BadRequest(new { error = "Valid email required." });
        if ((input.Password ?? "").Length < 8) return BadRequest(new { error = "Password must be at least 8 characters." });
        var plan = await _db.Plans.FindAsync(input.PlanId);
        if (plan == null) return BadRequest(new { error = "Choose a plan." });
        string? domain = null;
        if (!string.IsNullOrWhiteSpace(input.CustomDomain))
        {
            domain = Helpers.NormalizeDomain(input.CustomDomain);
            if (domain == null) return BadRequest(new { error = "Domain should look like acmepolymers.com" });
            if (await _db.Tenants.AnyAsync(t => t.CustomDomain == domain)) return BadRequest(new { error = "That domain is already used by another customer." });
        }
        var ends = input.Trial ? DateTime.UtcNow.AddDays(_p.TrialDays) : DateTime.UtcNow.AddYears(Math.Clamp(input.Years, 1, 10));
        var t = await TenantFactory.CreateAsync(_db, input.CompanyName.Trim(), slug, Helpers.Clean(input.OwnerName, 100) ?? input.CompanyName,
            email, Helpers.Clean(input.Phone, 40), input.Password!, plan, ends, input.Trial,
            input.Trial ? 0 : input.Amount ?? plan.PriceYearly * Math.Clamp(input.Years, 1, 10), input.Trial ? "Trial" : "Manual");

        if (domain != null) { t.CustomDomain = domain; t.CustomDomainVerified = input.DomainVerified; }
        if (!input.Trial && !string.IsNullOrWhiteSpace(input.Reference))
            await _db.SubscriptionPayments.Where(s => s.TenantId == t.Id).ExecuteUpdateAsync(x => x.SetProperty(s => s.Reference, Helpers.Clean(input.Reference, 200)));
        var profile = await _db.SiteProfiles.IgnoreQueryFilters().FirstAsync(p => p.TenantId == t.Id);
        profile.Address = Helpers.Clean(input.Address, 500);
        profile.GstNo = Helpers.Clean(input.GstNo, 30)?.ToUpperInvariant();
        if (!string.IsNullOrWhiteSpace(input.WhatsApp)) profile.WhatsApp = Helpers.Clean(input.WhatsApp, 40);
        await _db.SaveChangesAsync();
        return Ok(new { t.Id, url = _p.SiteUrl(t), adminUrl = _p.SiteUrl(t) + "/admin" });
    }

    [HttpGet("tenants/{id:int}")]
    public async Task<IActionResult> Tenant(int id)
    {
        var t = await _db.Tenants.AsNoTracking().Include(x => x.Plan).FirstOrDefaultAsync(x => x.Id == id);
        if (t == null) return NotFound();
        var payments = await _db.SubscriptionPayments.AsNoTracking().Where(s => s.TenantId == id).OrderByDescending(s => s.CreatedAt)
            .Select(s => new { s.Id, plan = s.Plan!.Name, s.PeriodStart, s.PeriodEnd, s.Amount, s.Currency, s.Method, s.Reference, s.Notes, s.CreatedAt }).ToListAsync();
        var users = await _db.Users.AsNoTracking().Where(u => u.TenantId == id).Select(u => new { u.Id, u.Name, u.Email }).ToListAsync();
        return Ok(new { tenant = t, url = _p.SiteUrl(t), cnameTarget = _p.CnameTarget, payments, users });
    }

    public record UpdateTenantIn(string Name, string OwnerEmail, string? OwnerPhone, int PlanId, bool IsSuspended, DateTime? SubscriptionEndsAt);

    [HttpPut("tenants/{id:int}")]
    public async Task<IActionResult> UpdateTenant(int id, UpdateTenantIn input)
    {
        var t = await _db.Tenants.FindAsync(id);
        if (t == null) return NotFound();
        if (!await _db.Plans.AnyAsync(p => p.Id == input.PlanId)) return BadRequest(new { error = "Unknown plan." });
        t.Name = Helpers.Clean(input.Name, 150) ?? t.Name;
        t.OwnerEmail = Helpers.Clean(input.OwnerEmail, 200)?.ToLowerInvariant() ?? t.OwnerEmail;
        t.OwnerPhone = Helpers.Clean(input.OwnerPhone, 40);
        t.PlanId = input.PlanId; t.IsSuspended = input.IsSuspended;
        if (input.SubscriptionEndsAt is DateTime d) t.SubscriptionEndsAt = DateTime.SpecifyKind(d, DateTimeKind.Utc);
        await _db.SaveChangesAsync();
        TenantMiddleware.Invalidate(_cache, t);
        return Ok(new { ok = true });
    }

    public record PaymentIn(int PlanId, int Years, decimal Amount, string? Reference, string? Notes);

    /// <summary>Record a bank transfer / UPI / cash payment and extend the subscription.</summary>
    [HttpPost("tenants/{id:int}/payments")]
    public async Task<IActionResult> RecordPayment(int id, PaymentIn input, [FromServices] SubscriptionService subs)
    {
        var t = await _db.Tenants.FindAsync(id);
        var plan = await _db.Plans.FindAsync(input.PlanId);
        if (t == null || plan == null) return NotFound();
        if (input.Amount < 0) return BadRequest(new { error = "Amount cannot be negative." });
        var p = await subs.ExtendAsync(t, plan, Math.Clamp(input.Years, 1, 10), input.Amount, "Manual",
            Helpers.Clean(input.Reference, 200), Helpers.Clean(input.Notes, 1000));
        return Ok(new { ok = true, endsAt = t.SubscriptionEndsAt, paymentId = p.Id });
    }

    public record ResetPasswordIn(string Password);

    [HttpPost("tenants/{id:int}/reset-password")]
    public async Task<IActionResult> ResetPassword(int id, ResetPasswordIn input)
    {
        if ((input.Password ?? "").Length < 8) return BadRequest(new { error = "Password must be at least 8 characters." });
        var u = await _db.Users.Where(x => x.TenantId == id).OrderBy(x => x.Id).FirstOrDefaultAsync();
        if (u == null) return NotFound();
        u.PasswordHash = BCrypt.Net.BCrypt.HashPassword(input.Password);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true, email = u.Email });
    }

    public record SuperDomainIn(string? Domain, bool Verified);

    /// <summary>Super user sets, changes or removes a customer's own domain.</summary>
    [HttpPut("tenants/{id:int}/domain")]
    public async Task<IActionResult> SetDomain(int id, SuperDomainIn input)
    {
        var t = await _db.Tenants.FindAsync(id);
        if (t == null) return NotFound();
        TenantMiddleware.Invalidate(_cache, t);
        if (string.IsNullOrWhiteSpace(input.Domain))
        {
            t.CustomDomain = null; t.CustomDomainVerified = false;
        }
        else
        {
            var d = Helpers.NormalizeDomain(input.Domain);
            if (d == null) return BadRequest(new { error = "Domain should look like acmepolymers.com" });
            if (d == _p.Domain || d.EndsWith("." + _p.Domain)) return BadRequest(new { error = "That domain belongs to the platform." });
            if (await _db.Tenants.AnyAsync(x => x.CustomDomain == d && x.Id != id)) return BadRequest(new { error = "That domain is already used by another customer." });
            if (t.CustomDomain != d) t.DomainVerifyToken = "pt-" + Helpers.RandomToken(12);
            t.CustomDomain = d; t.CustomDomainVerified = input.Verified;
        }
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }

    [HttpGet("check-slug")]
    public async Task<IActionResult> CheckSlug(string slug)
    {
        slug = (slug ?? "").Trim().ToLowerInvariant();
        return Ok(new { available = Helpers.IsValidSubdomain(slug) && !await _db.Tenants.AnyAsync(t => t.Slug == slug) });
    }

    [HttpPost("tenants/{id:int}/verify-domain")]
    public async Task<IActionResult> ForceVerifyDomain(int id, bool verified = true)
    {
        var t = await _db.Tenants.FindAsync(id);
        if (t == null || t.CustomDomain == null) return BadRequest(new { error = "No domain set." });
        t.CustomDomainVerified = verified;
        await _db.SaveChangesAsync();
        TenantMiddleware.Invalidate(_cache, t);
        return Ok(new { ok = true });
    }

    // ------------------------------------------------------------ Plans

    [HttpGet("plans")]
    public async Task<IActionResult> Plans() =>
        Ok(await _db.Plans.AsNoTracking().OrderBy(p => p.SortOrder).Select(p => new
        { p.Id, p.Name, p.Description, p.PriceYearly, p.Currency, p.MaxProducts, p.AllowCustomDomain, p.Features, p.IsActive, p.SortOrder,
          tenants = _db.Tenants.Count(t => t.PlanId == p.Id) }).ToListAsync());

    [HttpPost("plans")]
    public async Task<IActionResult> CreatePlan(Plan input)
    {
        input.Id = 0;
        if (Helpers.Clean(input.Name) == null) return BadRequest(new { error = "Name is required." });
        _db.Plans.Add(input);
        await _db.SaveChangesAsync();
        return Ok(input);
    }

    [HttpPut("plans/{id:int}")]
    public async Task<IActionResult> UpdatePlan(int id, Plan input)
    {
        var p = await _db.Plans.FindAsync(id);
        if (p == null) return NotFound();
        if (Helpers.Clean(input.Name) == null) return BadRequest(new { error = "Name is required." });
        p.Name = input.Name.Trim(); p.Description = Helpers.Clean(input.Description, 500); p.PriceYearly = input.PriceYearly;
        p.Currency = string.IsNullOrWhiteSpace(input.Currency) ? "INR" : input.Currency.Trim().ToUpperInvariant();
        p.MaxProducts = input.MaxProducts; p.AllowCustomDomain = input.AllowCustomDomain; p.Features = Helpers.Clean(input.Features, 3000);
        p.IsActive = input.IsActive; p.SortOrder = input.SortOrder;
        await _db.SaveChangesAsync();
        _cache.Remove("plans");
        return Ok(p);
    }
}
