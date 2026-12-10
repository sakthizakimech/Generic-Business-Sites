using System.Text;
using System.Text.Encodings.Web;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using PolyTrade.Data;
using PolyTrade.Services;
using PolyTrade.Tenancy;

var builder = WebApplication.CreateBuilder(args);
var cfg = builder.Configuration;

// ---------------------------------------------------------------- Storage (SQLite + uploads live in DataDir)
var dataDir = Path.GetFullPath(cfg["DataDir"] ?? Path.Combine(builder.Environment.ContentRootPath, "App_Data"));
Directory.CreateDirectory(dataDir);
builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlite($"Data Source={Path.Combine(dataDir, "polytrade.db")}"));
builder.Services.AddSingleton(new ImageStore(Path.Combine(dataDir, "uploads")));

// ---------------------------------------------------------------- Options & services
builder.Services.Configure<PlatformOptions>(cfg.GetSection("Platform"));
builder.Services.Configure<JwtOptions>(cfg.GetSection("Jwt"));
builder.Services.Configure<SmtpOptions>(cfg.GetSection("Smtp"));
builder.Services.Configure<RazorpayOptions>(cfg.GetSection("Razorpay"));
builder.Services.AddMemoryCache();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<TenantContext>();
builder.Services.AddScoped<SubscriptionService>();
builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<EmailService>();
builder.Services.AddSingleton<DomainVerifier>();
builder.Services.AddHttpClient<RazorpayService>();
builder.Services.AddSingleton<IAuthorizationHandler, SiteMatchHandler>();
builder.Services.AddControllers();

// ---------------------------------------------------------------- Auth
var jwtKey = cfg["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || jwtKey.Length < 32)
    throw new InvalidOperationException("Set Jwt:Key in appsettings.json (or env Jwt__Key) to a random string of at least 32 characters.");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = cfg["Jwt:Issuer"] ?? "polytrade",
        ValidateAudience = true, ValidAudience = cfg["Jwt:Issuer"] ?? "polytrade",
        ValidateLifetime = true, ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
    };
});
builder.Services.AddAuthorization(Policies.Add);

// ---------------------------------------------------------------- Rate limits (per IP)
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    static string Ip(HttpContext h) => h.Connection.RemoteIpAddress?.ToString() ?? "x";
    o.AddPolicy("forms", h => RateLimitPartition.GetFixedWindowLimiter(Ip(h), _ => new() { PermitLimit = 5, Window = TimeSpan.FromMinutes(10) }));
    o.AddPolicy("login", h => RateLimitPartition.GetFixedWindowLimiter(Ip(h), _ => new() { PermitLimit = 10, Window = TimeSpan.FromMinutes(5) }));
    o.AddPolicy("visits", h => RateLimitPartition.GetFixedWindowLimiter(Ip(h), _ => new() { PermitLimit = 60, Window = TimeSpan.FromMinutes(1) }));
});

builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownNetworks.Clear(); o.KnownProxies.Clear(); // runs behind Caddy / Nginx on the same machine
});

var app = builder.Build();

// ---------------------------------------------------------------- Database
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    await Seeder.SeedAsync(db, cfg, app.Logger);
}

// ---------------------------------------------------------------- Pipeline
app.UseForwardedHeaders();
if (!app.Environment.IsDevelopment()) app.UseExceptionHandler(e => e.Run(async h =>
{
    h.Response.StatusCode = 500;
    await h.Response.WriteAsJsonAsync(new { error = "Something went wrong. Please try again." });
}));

app.Use(async (h, next) =>
{
    h.Response.Headers["X-Content-Type-Options"] = "nosniff";
    h.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    h.Response.Headers["X-Frame-Options"] = "SAMEORIGIN";
    await next();
});

app.UseMiddleware<TenantMiddleware>();

var uploads = app.Services.GetRequiredService<ImageStore>().Root;
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploads), RequestPath = "/uploads",
    OnPrepareResponse = c => c.Context.Response.Headers.CacheControl = "public,max-age=2592000"
});
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = c =>
    {
        if (c.Context.Request.Path.StartsWithSegments("/assets"))
            c.Context.Response.Headers.CacheControl = "public,max-age=31536000,immutable";
    }
});

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapFallback("/api/{**rest}", () => Results.NotFound(new { error = "Not found" }));

// ---------------------------------------------------------------- SEO: robots.txt and sitemap.xml per trader site
app.MapGet("/robots.txt", (TenantContext ctx, IOptions<PlatformOptions> p) =>
{
    var baseUrl = ctx.Tenant != null ? p.Value.SiteUrl(ctx.Tenant) : $"{p.Value.PublicScheme}://{p.Value.Domain}{p.Value.PublicPortSuffix}";
    return Results.Text($"User-agent: *\nDisallow: /admin\nDisallow: /super\nDisallow: /api/\nSitemap: {baseUrl}/sitemap.xml\n");
});
app.MapGet("/sitemap.xml", async (TenantContext ctx, AppDbContext db, IOptions<PlatformOptions> p) =>
{
    var sb = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
    void Url(string u) => sb.Append($"  <url><loc>{System.Security.SecurityElement.Escape(u)}</loc></url>\n");
    if (ctx.Tenant != null)
    {
        var b = p.Value.SiteUrl(ctx.Tenant);
        foreach (var path in new[] { "", "/products", "/products?type=Virgin", "/products?type=Recycled", "/about", "/contact" }) Url(b + path);
        foreach (var s in await db.Products.Where(x => x.IsActive).Select(x => x.Slug).ToListAsync()) Url($"{b}/products/{s}");
    }
    else
    {
        var b = $"{p.Value.PublicScheme}://{p.Value.Domain}{p.Value.PublicPortSuffix}";
        Url(b); Url(b + "/signup");
    }
    sb.Append("</urlset>");
    return Results.Content(sb.ToString(), "application/xml");
});

// ---------------------------------------------------------------- Vue app: every other URL returns index.html with the right <title>/<meta>
app.MapFallback(async (HttpContext h, TenantContext ctx, AppDbContext db, IOptions<PlatformOptions> p, IWebHostEnvironment env) =>
{
    var file = env.WebRootFileProvider.GetFileInfo("index.html");
    if (!file.Exists)
        return Results.Text("Front-end not built yet. Run: dotnet build (it builds ClientApp automatically) or see README.", "text/plain", statusCode: 503);
    string html;
    using (var r = new StreamReader(file.CreateReadStream())) html = await r.ReadToEndAsync();

    string title = p.Value.Name + " – Websites for Plastic Raw Material Traders";
    string desc = "Get a professional, mobile-friendly website for your virgin and recycled plastic raw material business. Product catalogue, enquiries, customers and your own domain.";
    string? image = null;
    if (ctx.Tenant != null)
    {
        var prof = await db.SiteProfiles.AsNoTracking().FirstOrDefaultAsync();
        var company = prof?.CompanyName ?? ctx.Tenant.Name;
        title = $"{company} – {prof?.Tagline ?? "Plastic Raw Materials"}";
        desc = prof?.MetaDescription ?? prof?.HeroSubtitle ?? desc;
        image = prof?.LogoPath;
        var path = h.Request.Path.Value ?? "/";
        if (path.StartsWith("/products/"))
        {
            var slug = path["/products/".Length..].Trim('/');
            var prod = await db.Products.AsNoTracking().Where(x => x.Slug == slug && x.IsActive)
                .Select(x => new { x.Name, x.Type, x.ShortDescription, img = x.Images.OrderBy(i => i.SortOrder).Select(i => i.FilePath).FirstOrDefault() })
                .FirstOrDefaultAsync();
            if (prod != null) { title = $"{prod.Name} ({prod.Type}) | {company}"; desc = prod.ShortDescription ?? desc; image = prod.img ?? image; }
        }
        else if (path.StartsWith("/products")) title = $"Products – Virgin & Recycled Polymers | {company}";
        else if (path.StartsWith("/about")) title = $"About Us | {company}";
        else if (path.StartsWith("/contact")) title = $"Contact Us | {company}";
    }
    var enc = HtmlEncoder.Default;
    var meta = $"<title>{enc.Encode(title)}</title>\n<meta name=\"description\" content=\"{enc.Encode(desc)}\">\n" +
               $"<meta property=\"og:title\" content=\"{enc.Encode(title)}\">\n<meta property=\"og:description\" content=\"{enc.Encode(desc)}\">\n" +
               (image != null ? $"<meta property=\"og:image\" content=\"{enc.Encode(image)}\">\n" : "");
    html = System.Text.RegularExpressions.Regex.Replace(html, "<title>.*?</title>", meta.Replace("$", "$$"));
    h.Response.Headers.CacheControl = "no-cache";
    return Results.Content(html, "text/html; charset=utf-8");
});

app.Run();
