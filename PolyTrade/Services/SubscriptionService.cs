using Microsoft.Extensions.Caching.Memory;
using PolyTrade.Data;
using PolyTrade.Models;
using PolyTrade.Tenancy;

namespace PolyTrade.Services;

public class SubscriptionService
{
    private readonly AppDbContext _db;
    private readonly IMemoryCache _cache;
    public SubscriptionService(AppDbContext db, IMemoryCache cache) { _db = db; _cache = cache; }

    /// <summary>Adds paid years to a tenant. A renewal before expiry stacks on top of the remaining time.</summary>
    public async Task<SubscriptionPayment> ExtendAsync(Tenant t, Plan plan, int years, decimal amount, string method, string? reference, string? notes)
    {
        var start = t.SubscriptionEndsAt > DateTime.UtcNow && !t.IsTrial ? t.SubscriptionEndsAt : DateTime.UtcNow;
        var end = start.AddYears(years);
        t.PlanId = plan.Id;
        t.SubscriptionEndsAt = end;
        t.IsTrial = false;
        var p = new SubscriptionPayment
        {
            TenantId = t.Id, PlanId = plan.Id, PeriodStart = start, PeriodEnd = end, Amount = amount,
            Currency = plan.Currency, Method = method, Reference = reference, Notes = notes
        };
        _db.SubscriptionPayments.Add(p);
        await _db.SaveChangesAsync();
        TenantMiddleware.Invalidate(_cache, t);
        return p;
    }
}
