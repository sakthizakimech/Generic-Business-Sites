namespace PolyTrade.Models;

/// <summary>Marks rows that belong to one trader (tenant). Filtered automatically by AppDbContext.</summary>
public interface ITenantEntity
{
    int TenantId { get; set; }
}

public static class Roles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string TenantAdmin = "TenantAdmin";
}

// ---------------------------------------------------------------- Platform (SaaS) tables

public class Plan
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public decimal PriceYearly { get; set; }
    public string Currency { get; set; } = "INR";
    public int MaxProducts { get; set; } = 50;
    public bool AllowCustomDomain { get; set; }
    /// <summary>One feature per line, shown on the pricing table.</summary>
    public string? Features { get; set; }
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
}

public class Tenant
{
    public int Id { get; set; }
    /// <summary>Sub-domain: {Slug}.{PlatformDomain}</summary>
    public string Slug { get; set; } = "";
    public string Name { get; set; } = "";
    public string OwnerEmail { get; set; } = "";
    public string? OwnerPhone { get; set; }
    public int PlanId { get; set; }
    public Plan? Plan { get; set; }
    public DateTime SubscriptionEndsAt { get; set; }
    public bool IsTrial { get; set; }
    public bool IsSuspended { get; set; }
    public string? CustomDomain { get; set; }
    public bool CustomDomainVerified { get; set; }
    public string DomainVerifyToken { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public SiteProfile? Profile { get; set; }
}

/// <summary>Payment / subscription history. Each row extends the tenant's paid-until date.</summary>
public class SubscriptionPayment
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int PlanId { get; set; }
    public Plan? Plan { get; set; }
    public DateTime PeriodStart { get; set; }
    public DateTime PeriodEnd { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "INR";
    /// <summary>Trial, Razorpay, Manual</summary>
    public string Method { get; set; } = "Manual";
    public string? Reference { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class PaymentOrder
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int PlanId { get; set; }
    public string GatewayOrderId { get; set; } = "";
    public long AmountMinor { get; set; }
    public string Currency { get; set; } = "INR";
    public string Status { get; set; } = "Created"; // Created, Paid, Failed
    public string? GatewayPaymentId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class User
{
    public int Id { get; set; }
    /// <summary>Null for platform super admins.</summary>
    public int? TenantId { get; set; }
    public string Email { get; set; } = "";
    public string Name { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = Roles.TenantAdmin;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

// ---------------------------------------------------------------- Per-trader tables

public class SiteProfile : ITenantEntity
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string CompanyName { get; set; } = "";
    public string? Tagline { get; set; }
    public string? HeroTitle { get; set; }
    public string? HeroSubtitle { get; set; }
    public string? AboutText { get; set; }
    public string? Mission { get; set; }
    public string? LogoPath { get; set; }
    public string PrimaryColor { get; set; } = "#0b5cad";
    public string? Phone { get; set; }
    public string? WhatsApp { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? MapEmbedUrl { get; set; }
    public string? GstNo { get; set; }
    public int? YearsInBusiness { get; set; }
    public int? ClientsServed { get; set; }
    public int? TonnesPerMonth { get; set; }
    /// <summary>One per line.</summary>
    public string? Certifications { get; set; }
    /// <summary>One per line.</summary>
    public string? Industries { get; set; }
    public string? FacebookUrl { get; set; }
    public string? LinkedInUrl { get; set; }
    public string? InstagramUrl { get; set; }
    /// <summary>Enquiry notifications go here.</summary>
    public string? NotifyEmail { get; set; }
    public string? MetaDescription { get; set; }
}

public class Category : ITenantEntity
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string? Description { get; set; }
    public int SortOrder { get; set; }
}

public static class ProductTypes
{
    public const string Virgin = "Virgin";
    public const string Recycled = "Recycled";
    public static bool IsValid(string? t) => t is Virgin or Recycled;
}

public class Product : ITenantEntity
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int? CategoryId { get; set; }
    public Category? Category { get; set; }
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string Type { get; set; } = ProductTypes.Virgin;
    /// <summary>Granules, Regrind, Flakes, Powder, Lumps, Pellets</summary>
    public string? Form { get; set; }
    public string? Grade { get; set; }
    public string? Mfi { get; set; }
    public string? Density { get; set; }
    public string? Color { get; set; }
    public string? Applications { get; set; }
    public string? Packaging { get; set; }
    public string? MinOrderQty { get; set; }
    public string? Price { get; set; }
    public string? ShortDescription { get; set; }
    public string? Description { get; set; }
    public bool IsFeatured { get; set; }
    public bool IsActive { get; set; } = true;
    public int ViewCount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public List<ProductImage> Images { get; set; } = new();
}

public class ProductImage : ITenantEntity
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int ProductId { get; set; }
    public string FilePath { get; set; } = "";
    public int SortOrder { get; set; }
}

public class Customer : ITenantEntity
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public string CompanyName { get; set; } = "";
    public string? ContactPerson { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? GstNo { get; set; }
    public string? City { get; set; }
    public string? Country { get; set; }
    public string? Notes { get; set; }
    /// <summary>Show this customer's name on the public "Our clients" strip.</summary>
    public bool ShowOnWebsite { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public static class EnquiryStatus
{
    public static readonly string[] All = { "New", "Contacted", "Quoted", "Closed" };
}

public class Enquiry : ITenantEntity
{
    public int Id { get; set; }
    public int TenantId { get; set; }
    public int? ProductId { get; set; }
    public Product? Product { get; set; }
    public int? CustomerId { get; set; }
    public Customer? Customer { get; set; }
    public string Name { get; set; } = "";
    public string? Company { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Quantity { get; set; }
    public string? Message { get; set; }
    public string Status { get; set; } = "New";
    public string? AdminNotes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Visit : ITenantEntity
{
    public long Id { get; set; }
    public int TenantId { get; set; }
    public string Path { get; set; } = "/";
    public int? ProductId { get; set; }
    public string Device { get; set; } = "Desktop";
    public string IpHash { get; set; } = "";
    public DateTime VisitedAt { get; set; } = DateTime.UtcNow;
}
