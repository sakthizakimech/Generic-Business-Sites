using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using PolyTrade.Data;
using PolyTrade.Models;
using PolyTrade.Services;
using PolyTrade.Tenancy;

namespace PolyTrade.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly TenantContext _ctx;
    private readonly TokenService _tokens;

    public AuthController(AppDbContext db, TenantContext ctx, TokenService tokens) { _db = db; _ctx = ctx; _tokens = tokens; }

    public record LoginIn(string Email, string Password);

    /// <summary>On a trader's site: logs in that trader's admin. On the platform host: logs in a super admin.</summary>
    [HttpPost("login")]
    [EnableRateLimiting("login")]
    public async Task<IActionResult> Login(LoginIn input)
    {
        var email = (input.Email ?? "").Trim().ToLowerInvariant();
        User? u = _ctx.Mode switch
        {
            SiteMode.Tenant => await _db.Users.FirstOrDefaultAsync(x => x.TenantId == _ctx.Tenant!.Id && x.Email == email && x.Role == Roles.TenantAdmin),
            SiteMode.Platform => await _db.Users.FirstOrDefaultAsync(x => x.TenantId == null && x.Email == email && x.Role == Roles.SuperAdmin),
            _ => null
        };
        if (u == null || !BCrypt.Net.BCrypt.Verify(input.Password ?? "", u.PasswordHash))
            return Unauthorized(new { error = "Incorrect email or password." });
        return Ok(new { token = _tokens.Create(u), user = new { u.Name, u.Email, u.Role } });
    }

    public record PasswordIn(string CurrentPassword, string NewPassword);

    [Authorize]
    [HttpPost("password")]
    public async Task<IActionResult> ChangePassword(PasswordIn input)
    {
        var id = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub")!);
        var u = await _db.Users.FindAsync(id);
        if (u == null) return Unauthorized();
        if (!BCrypt.Net.BCrypt.Verify(input.CurrentPassword ?? "", u.PasswordHash)) return BadRequest(new { error = "Current password is wrong." });
        if ((input.NewPassword ?? "").Length < 8) return BadRequest(new { error = "New password must be at least 8 characters." });
        u.PasswordHash = BCrypt.Net.BCrypt.HashPassword(input.NewPassword);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }
}
