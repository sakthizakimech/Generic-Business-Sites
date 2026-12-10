using DnsClient;

namespace PolyTrade.Services;

/// <summary>Checks the TXT record a trader adds to prove they own their domain.</summary>
public class DomainVerifier
{
    public const string TxtPrefix = "_polytrade";
    private readonly LookupClient _dns = new(new LookupClientOptions { UseCache = false, Timeout = TimeSpan.FromSeconds(5) });

    public async Task<(bool ok, string message)> VerifyAsync(string domain, string token)
    {
        try
        {
            var res = await _dns.QueryAsync($"{TxtPrefix}.{domain}", QueryType.TXT);
            var values = res.Answers.TxtRecords().SelectMany(r => r.Text).ToList();
            if (values.Any(v => v.Trim() == token)) return (true, "Domain verified.");
            return (false, values.Count == 0
                ? $"No TXT record found at {TxtPrefix}.{domain} yet. DNS changes can take up to a few hours."
                : $"TXT record found but the value does not match.");
        }
        catch (Exception ex)
        {
            return (false, "DNS lookup failed: " + ex.Message);
        }
    }
}
