using PolyTrade.Models;

namespace PolyTrade.Tenancy;

public enum SiteMode { Platform, Tenant, Unknown }

/// <summary>Per-request: which site is being served.</summary>
public class TenantContext
{
    public SiteMode Mode { get; set; } = SiteMode.Unknown;
    public Tenant? Tenant { get; set; }
    public string Host { get; set; } = "";

    public bool IsActive(int graceDays) =>
        Tenant != null && !Tenant.IsSuspended && Tenant.SubscriptionEndsAt.AddDays(graceDays) >= DateTime.UtcNow;
}

public class PlatformOptions
{
    public string Name { get; set; } = "PolyTrade Cloud";
    /// <summary>Your main domain. Traders get {slug}.{Domain}.</summary>
    public string Domain { get; set; } = "localtest.me";
    /// <summary>Extra host names that show the platform (marketing + super admin).</summary>
    public string[] PlatformHosts { get; set; } = { "localhost", "127.0.0.1" };
    /// <summary>Traders point their domain's CNAME here.</summary>
    public string CnameTarget { get; set; } = "sites.localtest.me";
    /// <summary>Optional: for apex domains (example.com) traders add an A record to this IP.</summary>
    public string? ServerIp { get; set; }
    public string PublicScheme { get; set; } = "https";
    /// <summary>e.g. ":5000" in development, empty in production.</summary>
    public string PublicPortSuffix { get; set; } = "";
    public int TrialDays { get; set; } = 14;
    public int GraceDays { get; set; } = 7;
    public string? SupportEmail { get; set; }
    public string? SupportPhone { get; set; }
    /// <summary>Shown on the billing page when online payment is not configured.</summary>
    public string? ManualPaymentInstructions { get; set; }

    public string SiteUrl(Tenant t) =>
        t.CustomDomainVerified && !string.IsNullOrEmpty(t.CustomDomain)
            ? $"{PublicScheme}://www.{t.CustomDomain}"
            : $"{PublicScheme}://{t.Slug}.{Domain}{PublicPortSuffix}";
}
