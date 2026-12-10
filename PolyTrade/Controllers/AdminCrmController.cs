using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PolyTrade.Data;
using PolyTrade.Models;
using PolyTrade.Services;
using PolyTrade.Tenancy;

namespace PolyTrade.Controllers;

/// <summary>Customers and enquiries for a trader.</summary>
[ApiController]
[Authorize(Policy = Policies.TenantAdmin)]
[Route("api/admin")]
public class AdminCrmController : ControllerBase
{
    private readonly AppDbContext _db;
    public AdminCrmController(AppDbContext db) => _db = db;

    // ------------------------------------------------------------ Customers

    [HttpGet("customers")]
    public async Task<IActionResult> Customers(string? search)
    {
        var q = _db.Customers.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.ToLower();
            q = q.Where(c => c.CompanyName.ToLower().Contains(s) || (c.ContactPerson ?? "").ToLower().Contains(s)
                          || (c.Email ?? "").ToLower().Contains(s) || (c.Phone ?? "").Contains(s) || (c.City ?? "").ToLower().Contains(s));
        }
        return Ok(await q.OrderBy(c => c.CompanyName).Select(c => new
        {
            c.Id, c.CompanyName, c.ContactPerson, c.Email, c.Phone, c.GstNo, c.City, c.Country, c.Notes, c.ShowOnWebsite, c.CreatedAt,
            enquiries = _db.Enquiries.Count(e => e.CustomerId == c.Id)
        }).ToListAsync());
    }

    [HttpGet("customers/{id:int}")]
    public async Task<IActionResult> Customer(int id)
    {
        var c = await _db.Customers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        if (c == null) return NotFound();
        var enquiries = await _db.Enquiries.AsNoTracking().Where(e => e.CustomerId == id).OrderByDescending(e => e.CreatedAt)
            .Select(e => new { e.Id, e.CreatedAt, e.Status, e.Message, e.Quantity, product = e.Product == null ? null : e.Product.Name }).ToListAsync();
        return Ok(new { customer = c, enquiries });
    }

    public record CustomerIn(string CompanyName, string? ContactPerson, string? Email, string? Phone, string? GstNo,
        string? City, string? Country, string? Notes, bool ShowOnWebsite);

    private static string? Apply(Customer c, CustomerIn i)
    {
        var name = Helpers.Clean(i.CompanyName, 200);
        if (name == null) return "Company name is required.";
        c.CompanyName = name; c.ContactPerson = Helpers.Clean(i.ContactPerson, 120); c.Email = Helpers.Clean(i.Email, 200)?.ToLowerInvariant();
        c.Phone = Helpers.Clean(i.Phone, 40); c.GstNo = Helpers.Clean(i.GstNo, 30)?.ToUpperInvariant(); c.City = Helpers.Clean(i.City, 80);
        c.Country = Helpers.Clean(i.Country, 80); c.Notes = Helpers.Clean(i.Notes, 4000); c.ShowOnWebsite = i.ShowOnWebsite;
        return null;
    }

    [HttpPost("customers")]
    public async Task<IActionResult> CreateCustomer(CustomerIn input)
    {
        var c = new Customer();
        var err = Apply(c, input);
        if (err != null) return BadRequest(new { error = err });
        _db.Customers.Add(c);
        await _db.SaveChangesAsync();
        return Ok(c);
    }

    [HttpPut("customers/{id:int}")]
    public async Task<IActionResult> UpdateCustomer(int id, CustomerIn input)
    {
        var c = await _db.Customers.FirstOrDefaultAsync(x => x.Id == id);
        if (c == null) return NotFound();
        var err = Apply(c, input);
        if (err != null) return BadRequest(new { error = err });
        await _db.SaveChangesAsync();
        return Ok(c);
    }

    [HttpDelete("customers/{id:int}")]
    public async Task<IActionResult> DeleteCustomer(int id)
    {
        var c = await _db.Customers.FirstOrDefaultAsync(x => x.Id == id);
        if (c == null) return NotFound();
        await _db.Enquiries.Where(e => e.CustomerId == id).ExecuteUpdateAsync(s => s.SetProperty(e => e.CustomerId, (int?)null));
        _db.Customers.Remove(c);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }

    // ------------------------------------------------------------ Enquiries

    private IQueryable<Enquiry> EnquiryQuery(string? status, string? search)
    {
        var q = _db.Enquiries.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(e => e.Status == status);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.ToLower();
            q = q.Where(e => e.Name.ToLower().Contains(s) || (e.Company ?? "").ToLower().Contains(s) || (e.Email ?? "").ToLower().Contains(s)
                          || (e.Phone ?? "").Contains(s) || (e.Message ?? "").ToLower().Contains(s));
        }
        return q.OrderByDescending(e => e.CreatedAt);
    }

    [HttpGet("enquiries")]
    public async Task<IActionResult> Enquiries(string? status, string? search) =>
        Ok(await EnquiryQuery(status, search).Select(e => new
        {
            e.Id, e.Name, e.Company, e.Email, e.Phone, e.Quantity, e.Message, e.Status, e.AdminNotes, e.CreatedAt, e.CustomerId,
            product = e.Product == null ? null : e.Product.Name, productSlug = e.Product == null ? null : e.Product.Slug,
            customer = e.Customer == null ? null : e.Customer.CompanyName
        }).Take(1000).ToListAsync());

    public record EnquiryUpdate(string Status, string? AdminNotes);

    [HttpPut("enquiries/{id:int}")]
    public async Task<IActionResult> UpdateEnquiry(int id, EnquiryUpdate input)
    {
        var e = await _db.Enquiries.FirstOrDefaultAsync(x => x.Id == id);
        if (e == null) return NotFound();
        if (!EnquiryStatus.All.Contains(input.Status)) return BadRequest(new { error = "Invalid status." });
        e.Status = input.Status; e.AdminNotes = Helpers.Clean(input.AdminNotes, 4000);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }

    [HttpDelete("enquiries/{id:int}")]
    public async Task<IActionResult> DeleteEnquiry(int id)
    {
        var e = await _db.Enquiries.FirstOrDefaultAsync(x => x.Id == id);
        if (e == null) return NotFound();
        _db.Enquiries.Remove(e);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }

    /// <summary>Creates a customer from an enquiry (or links the existing one with the same email/phone).</summary>
    [HttpPost("enquiries/{id:int}/convert")]
    public async Task<IActionResult> Convert(int id)
    {
        var e = await _db.Enquiries.FirstOrDefaultAsync(x => x.Id == id);
        if (e == null) return NotFound();
        var c = await _db.Customers.FirstOrDefaultAsync(x => (e.Email != null && x.Email == e.Email) || (e.Phone != null && x.Phone == e.Phone));
        if (c == null)
        {
            c = new Customer { CompanyName = e.Company ?? e.Name, ContactPerson = e.Name, Email = e.Email?.ToLowerInvariant(), Phone = e.Phone };
            _db.Customers.Add(c);
            await _db.SaveChangesAsync();
        }
        await _db.Enquiries.Where(x => (e.Email != null && x.Email == e.Email) || (e.Phone != null && x.Phone == e.Phone) || x.Id == e.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(x => x.CustomerId, c.Id));
        return Ok(new { customerId = c.Id });
    }

    [HttpGet("enquiries/export")]
    public async Task<IActionResult> Export(string? status, string? search)
    {
        var rows = await EnquiryQuery(status, search).Select(e => new
        { e.CreatedAt, e.Name, e.Company, e.Email, e.Phone, product = e.Product == null ? "" : e.Product.Name, e.Quantity, e.Message, e.Status, e.AdminNotes }).ToListAsync();
        static string Csv(string? v)
        {
            v ??= "";
            if (v.Length > 0 && "=+-@".Contains(v[0])) v = "'" + v; // stop spreadsheet formula injection
            return "\"" + v.Replace("\"", "\"\"") + "\"";
        }
        var sb = new StringBuilder("Date,Name,Company,Email,Phone,Product,Quantity,Message,Status,Notes\n");
        foreach (var r in rows)
            sb.AppendLine(string.Join(",", Csv(r.CreatedAt.ToString("yyyy-MM-dd HH:mm")), Csv(r.Name), Csv(r.Company), Csv(r.Email), Csv(r.Phone),
                Csv(r.product), Csv(r.Quantity), Csv(r.Message), Csv(r.Status), Csv(r.AdminNotes)));
        return File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray(), "text/csv", $"enquiries-{DateTime.UtcNow:yyyyMMdd}.csv");
    }
}
