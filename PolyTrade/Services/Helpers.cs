using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace PolyTrade.Services;

public static partial class Helpers
{
    [GeneratedRegex("[^a-z0-9]+")] private static partial Regex NonSlug();
    [GeneratedRegex("^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$")] private static partial Regex SubdomainRx();
    [GeneratedRegex(@"^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$")] private static partial Regex DomainRx();

    public static readonly HashSet<string> ReservedSlugs = new(StringComparer.OrdinalIgnoreCase)
    { "www", "api", "admin", "app", "mail", "sites", "static", "cdn", "support", "help", "billing", "super", "demo-admin" };

    public static string Slugify(string s)
    {
        var slug = NonSlug().Replace(s.Trim().ToLowerInvariant(), "-").Trim('-');
        return slug.Length > 80 ? slug[..80].Trim('-') : slug;
    }

    public static bool IsValidSubdomain(string s) => SubdomainRx().IsMatch(s) && !ReservedSlugs.Contains(s);

    public static string? NormalizeDomain(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return null;
        var d = input.Trim().ToLowerInvariant();
        d = Regex.Replace(d, "^https?://", "");
        d = d.Split('/', '?', '#')[0].Split(':')[0].TrimEnd('.');
        if (d.StartsWith("www.")) d = d[4..];
        return DomainRx().IsMatch(d) ? d : null;
    }

    public static string HashIp(string? ip, string salt)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes((ip ?? "") + "|" + salt + "|" + DateTime.UtcNow.ToString("yyyyMMdd")));
        return Convert.ToHexString(bytes)[..24];
    }

    public static string RandomToken(int bytes = 16) => Convert.ToHexString(RandomNumberGenerator.GetBytes(bytes)).ToLowerInvariant();

    public static string DeviceFromUserAgent(string? ua)
    {
        ua = ua?.ToLowerInvariant() ?? "";
        if (ua.Contains("ipad") || ua.Contains("tablet")) return "Tablet";
        if (ua.Contains("mobi") || ua.Contains("android") || ua.Contains("iphone")) return "Mobile";
        return "Desktop";
    }

    public static string? Clean(string? s, int max = 4000)
    {
        if (string.IsNullOrWhiteSpace(s)) return null;
        s = s.Trim();
        return s.Length > max ? s[..max] : s;
    }
}
