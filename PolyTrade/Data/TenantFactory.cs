using PolyTrade.Models;
using PolyTrade.Services;

namespace PolyTrade.Data;

public static class TenantFactory
{
    public static readonly string[] DefaultCategories =
        { "PP (Polypropylene)", "HDPE", "LDPE", "LLDPE", "PVC", "PET", "ABS", "PS / HIPS", "Nylon (PA)", "Engineering Plastics" };

    /// <summary>Creates a trader with an owner login, a starter profile and default polymer categories.</summary>
    public static async Task<Tenant> CreateAsync(AppDbContext db, string company, string slug, string ownerName, string email,
        string? phone, string password, Plan plan, DateTime endsAt, bool isTrial, decimal? amount = null, string? method = null)
    {
        var t = new Tenant
        {
            Slug = slug, Name = company, OwnerEmail = email, OwnerPhone = phone, PlanId = plan.Id,
            SubscriptionEndsAt = endsAt, IsTrial = isTrial, DomainVerifyToken = "pt-" + Helpers.RandomToken(12)
        };
        db.Tenants.Add(t);
        await db.SaveChangesAsync();

        db.Users.Add(new User
        {
            TenantId = t.Id, Email = email, Name = ownerName, Role = Roles.TenantAdmin,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(password)
        });
        db.SiteProfiles.Add(new SiteProfile
        {
            TenantId = t.Id, CompanyName = company,
            Tagline = "Virgin & Recycled Plastic Raw Materials",
            HeroTitle = "Trusted Supplier of Virgin & Recycled Polymers",
            HeroSubtitle = "Consistent quality PP, HDPE, LDPE, LLDPE, PVC, PET and engineering plastics, delivered on time for manufacturers across industries.",
            AboutText = $"{company} is a trader and supplier of plastic raw materials. We supply prime virgin polymers from leading producers and quality-tested recycled granules, helping manufacturers reduce cost and environmental impact.",
            Email = email, Phone = phone, WhatsApp = phone, NotifyEmail = email,
            Industries = "Packaging\nAutomotive\nPipes & Fittings\nHousehold Products\nAgriculture\nTextiles & Fibre\nElectrical\nConstruction",
        });
        var order = 0;
        foreach (var c in DefaultCategories)
            db.Categories.Add(new Category { TenantId = t.Id, Name = c, Slug = Helpers.Slugify(c), SortOrder = order++ });
        db.SubscriptionPayments.Add(new SubscriptionPayment
        {
            TenantId = t.Id, PlanId = plan.Id, PeriodStart = DateTime.UtcNow, PeriodEnd = endsAt,
            Amount = amount ?? 0, Currency = plan.Currency, Method = method ?? (isTrial ? "Trial" : "Manual")
        });
        await db.SaveChangesAsync();
        return t;
    }
}
