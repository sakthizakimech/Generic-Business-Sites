using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace PolyTrade.Services;

public class RazorpayOptions
{
    public string? KeyId { get; set; }
    public string? KeySecret { get; set; }
}

/// <summary>Razorpay Orders API + checkout signature check. Leave keys empty to use manual payments only.</summary>
public class RazorpayService
{
    private readonly RazorpayOptions _o;
    private readonly HttpClient _http;

    public RazorpayService(IOptions<RazorpayOptions> o, HttpClient http) { _o = o.Value; _http = http; }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_o.KeyId) && !string.IsNullOrWhiteSpace(_o.KeySecret);
    public string? KeyId => _o.KeyId;

    public async Task<string> CreateOrderAsync(long amountMinor, string currency, string receipt)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, "https://api.razorpay.com/v1/orders")
        {
            Content = new StringContent(JsonSerializer.Serialize(new { amount = amountMinor, currency, receipt }), Encoding.UTF8, "application/json")
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Basic",
            Convert.ToBase64String(Encoding.UTF8.GetBytes($"{_o.KeyId}:{_o.KeySecret}")));
        var res = await _http.SendAsync(req);
        var body = await res.Content.ReadAsStringAsync();
        if (!res.IsSuccessStatusCode) throw new InvalidOperationException("Razorpay order failed: " + body);
        using var doc = JsonDocument.Parse(body);
        return doc.RootElement.GetProperty("id").GetString()!;
    }

    public bool VerifySignature(string orderId, string paymentId, string signature)
    {
        if (!IsConfigured) return false;
        using var h = new HMACSHA256(Encoding.UTF8.GetBytes(_o.KeySecret!));
        var expected = Convert.ToHexString(h.ComputeHash(Encoding.UTF8.GetBytes($"{orderId}|{paymentId}"))).ToLowerInvariant();
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(signature.ToLowerInvariant()));
    }
}
