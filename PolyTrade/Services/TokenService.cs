using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using PolyTrade.Models;

namespace PolyTrade.Services;

public class JwtOptions
{
    public string Key { get; set; } = "";
    public string Issuer { get; set; } = "polytrade";
    public int ExpiryHours { get; set; } = 12;
}

public class TokenService
{
    private readonly JwtOptions _o;
    public TokenService(Microsoft.Extensions.Options.IOptions<JwtOptions> o) => _o = o.Value;

    public const string TenantClaim = "pt_site";

    public string Create(User u)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, u.Id.ToString()),
            new(ClaimTypes.Name, u.Name),
            new(ClaimTypes.Email, u.Email),
            new(ClaimTypes.Role, u.Role),
            new(TenantClaim, u.TenantId?.ToString() ?? "platform"),
        };
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_o.Key)), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(_o.Issuer, _o.Issuer, claims, expires: DateTime.UtcNow.AddHours(_o.ExpiryHours), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
