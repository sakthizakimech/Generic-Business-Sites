using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PolyTrade.Data;
using PolyTrade.Models;
using PolyTrade.Services;
using PolyTrade.Tenancy;

namespace PolyTrade.Controllers;

/// <summary>Public, no-login endpoints for a trader's website.</summary>
[ApiController]
[Route("api/site")]
public class SiteController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly TenantContext _ctx;
    private readonly PlatformOptions _p;
    private readonly EmailService _email;
    private readonly IConfiguration _cfg;

    public SiteController(AppDbContext db, TenantContext ctx, IOptions<PlatformOptions> p, EmailService email, IConfiguration cfg)
    { _db = db; _ctx = ctx; _p = p.Value; _email = email; _cfg = cfg; }

    private bool Live => _ctx.Mode == SiteMode.Tenant && _ctx.IsActive(_p.GraceDays);
    private ActionResult NotLive() => StatusCode(503, new { error = "This website is currently unavailable." });

    /// <summary>Tells the Vue app what to show for this host.</summary>
    [HttpGet("context")]
    public async Task<IActionResult> Context()
    {
        var platform = new { name = _p.Name, domain = _p.Domain, trialDays = _p.TrialDays, supportEmail = _p.SupportEmail, supportPhone = _p.SupportPhone };
        if (_ctx.Mode != SiteMode.Tenant)
            return Ok(new { mode = _ctx.Mode.ToString().ToLowerInvariant(), platform });

        var t = _ctx.Tenant!;
        var profile = await _db.SiteProfiles.AsNoTracking().FirstOrDefaultAsync();
        var totalVisits = await _db.Visits.CountAsync();
        return Ok(new
        {
            mode = "tenant",
            platform,
            site = new
            {
                t.Slug, active = _ctx.IsActive(_p.GraceDays),
                url = _p.SiteUrl(t),
                profile,
                totalVisits,
            }
        });
    }

    [HttpGet("categories")]
    public async Task<IActionResult> Categories()
    {
        if (!Live) return NotLive();
        var cats = await _db.Categories.AsNoTracking().OrderBy(c => c.SortOrder).ThenBy(c => c.Name)
            .Select(c => new
            {
                c.Id, c.Name, c.Slug, c.Description,
                count = _db.Products.Count(p => p.CategoryId == c.Id && p.IsActive)
            }).ToListAsync();
        return Ok(cats);
    }

    [HttpGet("products")]
    public async Task<IActionResult> Products(string? type, string? category, string? form, string? search,
        bool? featured, string? sort, int page = 1, int pageSize = 24)
    {
        if (!Live) return NotLive();
        pageSize = Math.Clamp(pageSize, 1, 60);
        page = Math.Max(1, page);
        var q = _db.Products.AsNoTracking().Where(p => p.IsActive);
        if (ProductTypes.IsValid(type)) q = q.Where(p => p.Type == type);
        if (!string.IsNullOrWhiteSpace(category)) q = q.Where(p => p.Category != null && p.Category.Slug == category);
        if (!string.IsNullOrWhiteSpace(form)) q = q.Where(p => p.Form == form);
        if (featured == true) q = q.Where(p => p.IsFeatured);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            q = q.Where(p => p.Name.ToLower().Contains(s) || (p.Grade != null && p.Grade.ToLower().Contains(s))
                          || (p.Applications != null && p.Applications.ToLower().Contains(s))
                          || (p.Category != null && p.Category.Name.ToLower().Contains(s)));
        }
        q = sort switch
        {
            "name" => q.OrderBy(p => p.Name),
            "popular" => q.OrderByDescending(p => p.ViewCount),
            _ => q.OrderByDescending(p => p.IsFeatured).ThenByDescending(p => p.UpdatedAt),
        };
        var total = await q.CountAsync();
        var items = await q.Skip((page - 1) * pageSize).Take(pageSize).Select(p => new
        {
            p.Id, p.Name, p.Slug, p.Type, p.Form, p.Grade, p.Mfi, p.ShortDescription, p.Price, p.IsFeatured,
            category = p.Category == null ? null : p.Category.Name,
            categorySlug = p.Category == null ? null : p.Category.Slug,
            image = p.Images.OrderBy(i => i.SortOrder).Select(i => i.FilePath).FirstOrDefault()
        }).ToListAsync();
        var forms = await _db.Products.Where(p => p.IsActive && p.Form != null).Select(p => p.Form!).Distinct().OrderBy(f => f).ToListAsync();
        return Ok(new { total, page, pageSize, items, forms });
    }

    [HttpGet("products/{slug}")]
    public async Task<IActionResult> Product(string slug)
    {
        if (!Live) return NotLive();
        var p = await _db.Products.AsNoTracking().Include(x => x.Category).Include(x => x.Images)
            .FirstOrDefaultAsync(x => x.Slug == slug && x.IsActive);
        if (p == null) return NotFound();
        var related = await _db.Products.AsNoTracking()
            .Where(x => x.IsActive && x.Id != p.Id && (x.CategoryId == p.CategoryId || x.Type == p.Type))
            .OrderByDescending(x => x.CategoryId == p.CategoryId).ThenByDescending(x => x.IsFeatured).Take(4)
            .Select(x => new
            {
                x.Id, x.Name, x.Slug, x.Type, x.Form, x.Grade, x.ShortDescription, x.Price,
                category = x.Category == null ? null : x.Category.Name,
                image = x.Images.OrderBy(i => i.SortOrder).Select(i => i.FilePath).FirstOrDefault()
            }).ToListAsync();
        return Ok(new
        {
            p.Id, p.Name, p.Slug, p.Type, p.Form, p.Grade, p.Mfi, p.Density, p.Color, p.Applications, p.Packaging,
            p.MinOrderQty, p.Price, p.ShortDescription, p.Description, p.IsFeatured,
            category = p.Category == null ? null : new { p.Category.Name, p.Category.Slug },
            images = p.Images.OrderBy(i => i.SortOrder).Select(i => i.FilePath),
            related
        });
    }

    [HttpGet("clients")]
    public async Task<IActionResult> Clients()
    {
        if (!Live) return NotLive();
        return Ok(await _db.Customers.AsNoTracking().Where(c => c.ShowOnWebsite).OrderBy(c => c.CompanyName)
            .Select(c => new { c.CompanyName, c.City }).Take(40).ToListAsync());
    }

    public record EnquiryIn(string Name, string? Company, string? Email, string? Phone, string? Quantity, string? Message, int? ProductId, string? Website);

    [HttpPost("enquiries")]
    [EnableRateLimiting("forms")]
    public async Task<IActionResult> Enquire(EnquiryIn input)
    {
        if (!Live) return NotLive();
        if (!string.IsNullOrEmpty(input.Website)) return Ok(new { ok = true }); // honeypot: bots fill hidden field
        var name = Helpers.Clean(input.Name, 120);
        var email = Helpers.Clean(input.Email, 200);
        var phone = Helpers.Clean(input.Phone, 40);
        if (name == null) return BadRequest(new { error = "Please enter your name." });
        if (email == null && phone == null) return BadRequest(new { error = "Please enter an email or phone number." });
        if (email != null && !System.Net.Mail.MailAddress.TryCreate(email, out _)) return BadRequest(new { error = "Please enter a valid email." });

        Product? product = null;
        if (input.ProductId is int pid) product = await _db.Products.FirstOrDefaultAsync(p => p.Id == pid);

        var e = new Enquiry
        {
            Name = name, Company = Helpers.Clean(input.Company, 200), Email = email, Phone = phone,
            Quantity = Helpers.Clean(input.Quantity, 100), Message = Helpers.Clean(input.Message, 4000), ProductId = product?.Id
        };
        // Link to an existing customer with the same email or phone.
        e.CustomerId = await _db.Customers
            .Where(c => (email != null && c.Email == email) || (phone != null && c.Phone == phone))
            .Select(c => (int?)c.Id).FirstOrDefaultAsync();
        _db.Enquiries.Add(e);
        await _db.SaveChangesAsync();

        var profile = await _db.SiteProfiles.AsNoTracking().FirstOrDefaultAsync();
        var notify = profile?.NotifyEmail ?? profile?.Email ?? _ctx.Tenant!.OwnerEmail;
        _email.SendInBackground(notify,
            $"New enquiry{(product != null ? " for " + product.Name : "")} from {name}",
            $"Name: {name}\nCompany: {e.Company}\nEmail: {email}\nPhone: {phone}\nProduct: {product?.Name}\nQuantity: {e.Quantity}\n\n{e.Message}\n\nManage enquiries: {_p.SiteUrl(_ctx.Tenant!)}/admin/enquiries",
            email);
        return Ok(new { ok = true });
    }

    public record VisitIn(string? Path, int? ProductId);

    [HttpPost("visits")]
    [EnableRateLimiting("visits")]
    public async Task<IActionResult> Visit(VisitIn input)
    {
        if (!Live) return NoContent();
        var ua = Request.Headers.UserAgent.ToString();
        if (ua.Contains("bot", StringComparison.OrdinalIgnoreCase) || ua.Contains("spider", StringComparison.OrdinalIgnoreCase)) return NoContent();
        var path = Helpers.Clean(input.Path, 300) ?? "/";
        if (path.StartsWith("/admin")) return NoContent();
        _db.Visits.Add(new Visit
        {
            Path = path, ProductId = input.ProductId, Device = Helpers.DeviceFromUserAgent(ua),
            IpHash = Helpers.HashIp(HttpContext.Connection.RemoteIpAddress?.ToString(), _cfg["Jwt:Key"] ?? "")
        });
        if (input.ProductId is int pid)
            await _db.Products.Where(p => p.Id == pid).ExecuteUpdateAsync(s => s.SetProperty(p => p.ViewCount, p => p.ViewCount + 1));
        await _db.SaveChangesAsync();
        return NoContent();
    }
}
