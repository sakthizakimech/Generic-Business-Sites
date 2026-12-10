using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using PolyTrade.Models;
using PolyTrade.Services;

namespace PolyTrade.Tenancy;

public static class Policies
{
    public const string TenantAdmin = "TenantAdmin";
    public const string SuperAdmin = "SuperAdmin";

    public static void Add(AuthorizationOptions o)
    {
        o.AddPolicy(TenantAdmin, p => p.RequireRole(Roles.TenantAdmin).AddRequirements(new SiteMatchRequirement(false)));
        o.AddPolicy(SuperAdmin, p => p.RequireRole(Roles.SuperAdmin).AddRequirements(new SiteMatchRequirement(true)));
    }
}

/// <summary>A trader's login only works on that trader's own site; super admin only on the platform host.</summary>
public record SiteMatchRequirement(bool Platform) : IAuthorizationRequirement;

public class SiteMatchHandler : AuthorizationHandler<SiteMatchRequirement>
{
    private readonly IHttpContextAccessor _http;
    public SiteMatchHandler(IHttpContextAccessor http) => _http = http;

    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, SiteMatchRequirement req)
    {
        var ctx = _http.HttpContext?.RequestServices.GetRequiredService<TenantContext>();
        var tid = context.User.FindFirstValue(TokenService.TenantClaim);
        if (ctx == null || tid == null) return Task.CompletedTask;
        if (req.Platform ? (ctx.Mode == SiteMode.Platform && tid == "platform")
                         : (ctx.Mode == SiteMode.Tenant && tid == ctx.Tenant!.Id.ToString()))
            context.Succeed(req);
        return Task.CompletedTask;
    }
}
