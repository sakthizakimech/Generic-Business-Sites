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

/// <summary>Trader's dashboard, website settings, custom domain and subscription.</summary>
[ApiController]
[Authorize(Policy = Policies.TenantAdmin)]
[Route("api/admin")]
public class AdminSiteController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly TenantContext _ctx;
    private readonly PlatformOptions _p;
    private readonly ImageStore _images;
    private readonly IMemoryCache _cache;

    public AdminSiteController(AppDbContext db, TenantContext ctx, IOptions<PlatformOptions> p, ImageStore images, IMemoryCache cache)
    { _db = db; _ctx = ctx; _p = p.Value; _images = images; _cache = cache; }

    private async Task<Tenant> TrackedTenant() => await _db.Tenants.Include(t => t.Plan).FirstAsync(t => t.Id == _ctx.Tenant!.Id);

    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard()
    {
        var now = DateTime.UtcNow;
        var today = now.Date;
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var since30 = today.AddDays(-29);

        var daily = await _db.Visits.Where(v => v.VisitedAt >= since30)
            .GroupBy(v => v.VisitedAt.Date).Select(g => new { day = g.Key, count = g.Count() }).ToListAsync();
        var devices = await _db.Visits.Where(v => v.VisitedAt >= since30)
            .GroupBy(v => v.Device).Select(g => new { device = g.Key, count = g.Count() }).ToListAsync();
        var topProducts = await _db.Products.OrderByDescending(p => p.ViewCount).Take(5)
            .Select(p => new { p.Id, p.Name, p.Slug, views = p.ViewCount }).ToListAsync();
        var t = _ctx.Tenant!;

        return Ok(new
        {
            visits = new
            {
                today = await _db.Visits.CountAsync(v => v.VisitedAt >= today),
                month = await _db.Visits.CountAsync(v => v.VisitedAt >= monthStart),
                total = await _db.Visits.CountAsync(),
                uniqueToday = await _db.Visits.Where(v => v.VisitedAt >= today).Select(v => v.IpHash).Distinct().CountAsync(),
                daily = Enumerable.Range(0, 30).Select(i => since30.AddDays(i))
                    .Select(d => new { day = d.ToString("yyyy-MM-dd"), count = daily.FirstOrDefault(x => x.day == d)?.count ?? 0 }),
                devices,
            },
            products = new
            {
                total = await _db.Products.CountAsync(),
                active = await _db.Products.CountAsync(p => p.IsActive),
                virgin = await _db.Products.CountAsync(p => p.Type == ProductTypes.Virgin),
                recycled = await _db.Products.CountAsync(p => p.Type == ProductTypes.Recycled),
                top = topProducts,
            },
            enquiries = new
            {
                @new = await _db.Enquiries.CountAsync(e => e.Status == "New"),
                month = await _db.Enquiries.CountAsync(e => e.CreatedAt >= monthStart),
                total = await _db.Enquiries.CountAsync(),
                recent = await _db.Enquiries.OrderByDescending(e => e.CreatedAt).Take(6)
                    .Select(e => new { e.Id, e.Name, e.Company, e.Status, e.CreatedAt, product = e.Product == null ? null : e.Product.Name }).ToListAsync(),
            },
            customers = await _db.Customers.CountAsync(),
            subscription = new
            {
                plan = t.Plan?.Name, endsAt = t.SubscriptionEndsAt, t.IsTrial,
                daysLeft = (int)Math.Ceiling((t.SubscriptionEndsAt - now).TotalDays),
                active = _ctx.IsActive(_p.GraceDays)
            },
            siteUrl = _p.SiteUrl(t),
        });
    }

    // ------------------------------------------------------------ Website settings

    [HttpGet("profile")]
    public async Task<IActionResult> Profile() => Ok(await _db.SiteProfiles.AsNoTracking().FirstAsync());

    [HttpPut("profile")]
    public async Task<IActionResult> SaveProfile(SiteProfile input)
    {
        var p = await _db.SiteProfiles.FirstAsync();
        var company = Helpers.Clean(input.CompanyName, 150);
        if (company == null) return BadRequest(new { error = "Company name is required." });
        if (!System.Text.RegularExpressions.Regex.IsMatch(input.PrimaryColor ?? "", "^#[0-9a-fA-F]{6}$"))
            return BadRequest(new { error = "Colour must look like #0b5cad." });
        string? Url(string? u) { u = Helpers.Clean(u, 500); return u != null && (u.StartsWith("https://") || u.StartsWith("http://")) ? u : null; }

        p.CompanyName = company;
        p.Tagline = Helpers.Clean(input.Tagline, 200); p.HeroTitle = Helpers.Clean(input.HeroTitle, 200);
        p.HeroSubtitle = Helpers.Clean(input.HeroSubtitle, 500); p.AboutText = Helpers.Clean(input.AboutText, 8000);
        p.Mission = Helpers.Clean(input.Mission, 2000); p.PrimaryColor = input.PrimaryColor!;
        p.Phone = Helpers.Clean(input.Phone, 40); p.WhatsApp = Helpers.Clean(input.WhatsApp, 40); p.Email = Helpers.Clean(input.Email, 200);
        p.Address = Helpers.Clean(input.Address, 500); p.GstNo = Helpers.Clean(input.GstNo, 30);
        p.MapEmbedUrl = Url(input.MapEmbedUrl) is string m && m.StartsWith("https://www.google.com/maps/embed") ? m : null;
        p.YearsInBusiness = input.YearsInBusiness; p.ClientsServed = input.ClientsServed; p.TonnesPerMonth = input.TonnesPerMonth;
        p.Certifications = Helpers.Clean(input.Certifications, 2000); p.Industries = Helpers.Clean(input.Industries, 2000);
        p.FacebookUrl = Url(input.FacebookUrl); p.LinkedInUrl = Url(input.LinkedInUrl); p.InstagramUrl = Url(input.InstagramUrl);
        p.NotifyEmail = Helpers.Clean(input.NotifyEmail, 200); p.MetaDescription = Helpers.Clean(input.MetaDescription, 300);
        await _db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpPost("profile/logo")]
    public async Task<IActionResult> UploadLogo(IFormFile file)
    {
        var p = await _db.SiteProfiles.FirstAsync();
        var (path, error) = await _images.SaveAsync(_db.CurrentTenantId, file);
        if (path == null) return BadRequest(new { error });
        _images.Delete(p.LogoPath);
        p.LogoPath = path;
        await _db.SaveChangesAsync();
        return Ok(new { logoPath = path });
    }

    [HttpDelete("profile/logo")]
    public async Task<IActionResult> DeleteLogo()
    {
        var p = await _db.SiteProfiles.FirstAsync();
        _images.Delete(p.LogoPath);
        p.LogoPath = null;
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }

    // ------------------------------------------------------------ Custom domain

    private object DomainInfo(Tenant t) => new
    {
        allowed = t.Plan?.AllowCustomDomain ?? false,
        domain = t.CustomDomain,
        verified = t.CustomDomainVerified,
        defaultUrl = $"{_p.PublicScheme}://{t.Slug}.{_p.Domain}{_p.PublicPortSuffix}",
        records = t.CustomDomain == null ? null : new object[]
        {
            new { type = "TXT", name = $"{DomainVerifier.TxtPrefix}.{t.CustomDomain}", value = t.DomainVerifyToken, purpose = "Proves you own the domain" },
            new { type = "CNAME", name = $"www.{t.CustomDomain}", value = _p.CnameTarget, purpose = "Points www to your website" },
            !string.IsNullOrWhiteSpace(_p.ServerIp)
                ? new { type = "A", name = t.CustomDomain, value = _p.ServerIp!, purpose = "Points the bare domain to your website" }
                : new { type = "Forward", name = t.CustomDomain, value = $"https://www.{t.CustomDomain}", purpose = "Forward the bare domain to www (set at your registrar)" },
        }
    };

    [HttpGet("domain")]
    public async Task<IActionResult> Domain() => Ok(DomainInfo(await TrackedTenant()));

    public record DomainIn(string Domain);

    [HttpPut("domain")]
    public async Task<IActionResult> SetDomain(DomainIn input)
    {
        var t = await TrackedTenant();
        if (t.Plan?.AllowCustomDomain != true) return BadRequest(new { error = "Your plan does not include a custom domain. Please upgrade." });
        var d = Helpers.NormalizeDomain(input.Domain);
        if (d == null) return BadRequest(new { error = "Enter a domain like acmepolymers.com" });
        if (d == _p.Domain || d.EndsWith("." + _p.Domain)) return BadRequest(new { error = "That domain belongs to the platform." });
        if (await _db.Tenants.AnyAsync(x => x.CustomDomain == d && x.Id != t.Id)) return BadRequest(new { error = "That domain is already connected to another website." });
        TenantMiddleware.Invalidate(_cache, t);
        if (t.CustomDomain != d)
        {
            t.CustomDomain = d; t.CustomDomainVerified = false; t.DomainVerifyToken = "pt-" + Helpers.RandomToken(12);
        }
        await _db.SaveChangesAsync();
        return Ok(DomainInfo(t));
    }

    [HttpPost("domain/verify")]
    public async Task<IActionResult> VerifyDomain([FromServices] DomainVerifier verifier)
    {
        var t = await TrackedTenant();
        if (t.CustomDomain == null) return BadRequest(new { error = "Add a domain first." });
        if (t.Plan?.AllowCustomDomain != true) return BadRequest(new { error = "Your plan does not include a custom domain." });
        var (ok, message) = await verifier.VerifyAsync(t.CustomDomain, t.DomainVerifyToken);
        if (ok) { t.CustomDomainVerified = true; await _db.SaveChangesAsync(); TenantMiddleware.Invalidate(_cache, t); }
        return Ok(new { ok, message, info = DomainInfo(t) });
    }

    [HttpDelete("domain")]
    public async Task<IActionResult> RemoveDomain()
    {
        var t = await TrackedTenant();
        TenantMiddleware.Invalidate(_cache, t);
        t.CustomDomain = null; t.CustomDomainVerified = false;
        await _db.SaveChangesAsync();
        return Ok(DomainInfo(t));
    }

    // ------------------------------------------------------------ Subscription / billing

    [HttpGet("billing")]
    public async Task<IActionResult> Billing([FromServices] RazorpayService rzp)
    {
        var t = await TrackedTenant();
        return Ok(new
        {
            plan = t.Plan, endsAt = t.SubscriptionEndsAt, t.IsTrial, active = _ctx.IsActive(_p.GraceDays),
            daysLeft = (int)Math.Ceiling((t.SubscriptionEndsAt - DateTime.UtcNow).TotalDays),
            plans = await _db.Plans.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.SortOrder).ThenBy(p => p.PriceYearly).ToListAsync(),
            history = await _db.SubscriptionPayments.AsNoTracking().Where(s => s.TenantId == t.Id).OrderByDescending(s => s.CreatedAt)
                .Select(s => new { s.Id, plan = s.Plan!.Name, s.PeriodStart, s.PeriodEnd, s.Amount, s.Currency, s.Method, s.Reference, s.CreatedAt }).ToListAsync(),
            onlinePayment = rzp.IsConfigured,
            manualInstructions = _p.ManualPaymentInstructions,
            support = new { email = _p.SupportEmail, phone = _p.SupportPhone },
        });
    }

    public record OrderIn(int PlanId);

    [HttpPost("billing/order")]
    public async Task<IActionResult> CreateOrder(OrderIn input, [FromServices] RazorpayService rzp)
    {
        if (!rzp.IsConfigured) return BadRequest(new { error = "Online payment is not enabled. Please use the manual payment option." });
        var plan = await _db.Plans.FirstOrDefaultAsync(p => p.Id == input.PlanId && p.IsActive);
        if (plan == null) return BadRequest(new { error = "Unknown plan." });
        var t = _ctx.Tenant!;
        var amount = (long)Math.Round(plan.PriceYearly * 100m);
        var orderId = await rzp.CreateOrderAsync(amount, plan.Currency, $"t{t.Id}-{DateTime.UtcNow:yyyyMMddHHmmss}");
        _db.PaymentOrders.Add(new PaymentOrder { TenantId = t.Id, PlanId = plan.Id, GatewayOrderId = orderId, AmountMinor = amount, Currency = plan.Currency });
        await _db.SaveChangesAsync();
        var profile = await _db.SiteProfiles.AsNoTracking().FirstAsync();
        return Ok(new
        {
            keyId = rzp.KeyId, orderId, amount, currency = plan.Currency, name = _p.Name,
            description = $"{plan.Name} plan – 1 year", prefill = new { name = profile.CompanyName, email = t.OwnerEmail, contact = t.OwnerPhone }
        });
    }

    public record VerifyIn(string OrderId, string PaymentId, string Signature);

    [HttpPost("billing/verify")]
    public async Task<IActionResult> VerifyPayment(VerifyIn input, [FromServices] RazorpayService rzp, [FromServices] SubscriptionService subs)
    {
        var order = await _db.PaymentOrders.FirstOrDefaultAsync(o => o.GatewayOrderId == input.OrderId && o.TenantId == _ctx.Tenant!.Id);
        if (order == null) return BadRequest(new { error = "Unknown order." });
        if (order.Status == "Paid") return Ok(new { ok = true });
        if (!rzp.VerifySignature(input.OrderId, input.PaymentId, input.Signature))
        {
            order.Status = "Failed"; await _db.SaveChangesAsync();
            return BadRequest(new { error = "Payment could not be verified." });
        }
        order.Status = "Paid"; order.GatewayPaymentId = input.PaymentId;
        var t = await TrackedTenant();
        var plan = await _db.Plans.FirstAsync(p => p.Id == order.PlanId);
        await subs.ExtendAsync(t, plan, 1, order.AmountMinor / 100m, "Razorpay", input.PaymentId, null);
        return Ok(new { ok = true, endsAt = t.SubscriptionEndsAt });
    }
}
