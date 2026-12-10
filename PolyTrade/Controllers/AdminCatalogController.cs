using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PolyTrade.Data;
using PolyTrade.Models;
using PolyTrade.Services;
using PolyTrade.Tenancy;

namespace PolyTrade.Controllers;

[ApiController]
[Authorize(Policy = Policies.TenantAdmin)]
[Route("api/admin")]
public class AdminCatalogController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly TenantContext _ctx;
    private readonly ImageStore _images;

    public AdminCatalogController(AppDbContext db, TenantContext ctx, ImageStore images) { _db = db; _ctx = ctx; _images = images; }

    // ------------------------------------------------------------ Categories

    [HttpGet("categories")]
    public async Task<IActionResult> Categories() =>
        Ok(await _db.Categories.AsNoTracking().OrderBy(c => c.SortOrder).ThenBy(c => c.Name)
            .Select(c => new { c.Id, c.Name, c.Slug, c.Description, c.SortOrder, count = _db.Products.Count(p => p.CategoryId == c.Id) })
            .ToListAsync());

    public record CategoryIn(string Name, string? Description, int SortOrder);

    [HttpPost("categories")]
    public async Task<IActionResult> CreateCategory(CategoryIn input)
    {
        var name = Helpers.Clean(input.Name, 100);
        if (name == null) return BadRequest(new { error = "Name is required." });
        var c = new Category { Name = name, Description = Helpers.Clean(input.Description, 1000), SortOrder = input.SortOrder,
            Slug = await UniqueCategorySlug(Helpers.Slugify(name), 0) };
        _db.Categories.Add(c);
        await _db.SaveChangesAsync();
        return Ok(c);
    }

    [HttpPut("categories/{id:int}")]
    public async Task<IActionResult> UpdateCategory(int id, CategoryIn input)
    {
        var c = await _db.Categories.FindAsync(id);
        if (c == null || c.TenantId != _db.CurrentTenantId) return NotFound();
        var name = Helpers.Clean(input.Name, 100);
        if (name == null) return BadRequest(new { error = "Name is required." });
        if (name != c.Name) c.Slug = await UniqueCategorySlug(Helpers.Slugify(name), id);
        c.Name = name; c.Description = Helpers.Clean(input.Description, 1000); c.SortOrder = input.SortOrder;
        await _db.SaveChangesAsync();
        return Ok(c);
    }

    [HttpDelete("categories/{id:int}")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        var c = await _db.Categories.FirstOrDefaultAsync(x => x.Id == id);
        if (c == null) return NotFound();
        await _db.Products.Where(p => p.CategoryId == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.CategoryId, (int?)null));
        _db.Categories.Remove(c);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }

    private async Task<string> UniqueCategorySlug(string baseSlug, int exceptId)
    {
        if (string.IsNullOrEmpty(baseSlug)) baseSlug = "category";
        var slug = baseSlug; var i = 2;
        while (await _db.Categories.AnyAsync(c => c.Slug == slug && c.Id != exceptId)) slug = $"{baseSlug}-{i++}";
        return slug;
    }

    // ------------------------------------------------------------ Products

    [HttpGet("products")]
    public async Task<IActionResult> Products(string? search, string? type, int? categoryId)
    {
        var q = _db.Products.AsNoTracking();
        if (ProductTypes.IsValid(type)) q = q.Where(p => p.Type == type);
        if (categoryId != null) q = q.Where(p => p.CategoryId == categoryId);
        if (!string.IsNullOrWhiteSpace(search)) { var s = search.ToLower(); q = q.Where(p => p.Name.ToLower().Contains(s) || (p.Grade ?? "").ToLower().Contains(s)); }
        var items = await q.OrderByDescending(p => p.UpdatedAt).Select(p => new
        {
            p.Id, p.Name, p.Slug, p.Type, p.Form, p.Grade, p.IsActive, p.IsFeatured, p.ViewCount, p.UpdatedAt,
            category = p.Category == null ? null : p.Category.Name,
            image = p.Images.OrderBy(i => i.SortOrder).Select(i => i.FilePath).FirstOrDefault(),
        }).ToListAsync();
        var max = _ctx.Tenant!.Plan?.MaxProducts ?? 0;
        return Ok(new { items, limit = max, used = await _db.Products.CountAsync() });
    }

    [HttpGet("products/{id:int}")]
    public async Task<IActionResult> Product(int id)
    {
        var p = await _db.Products.AsNoTracking().Include(x => x.Images.OrderBy(i => i.SortOrder)).FirstOrDefaultAsync(x => x.Id == id);
        return p == null ? NotFound() : Ok(p);
    }

    public record ProductIn(string Name, string Type, int? CategoryId, string? Form, string? Grade, string? Mfi, string? Density,
        string? Color, string? Applications, string? Packaging, string? MinOrderQty, string? Price, string? ShortDescription,
        string? Description, bool IsFeatured, bool IsActive);

    private async Task<string?> Apply(Product p, ProductIn i)
    {
        var name = Helpers.Clean(i.Name, 150);
        if (name == null) return "Product name is required.";
        if (!ProductTypes.IsValid(i.Type)) return "Type must be Virgin or Recycled.";
        if (i.CategoryId != null && !await _db.Categories.AnyAsync(c => c.Id == i.CategoryId)) return "Unknown category.";
        if (p.Name != name || string.IsNullOrEmpty(p.Slug))
        {
            var baseSlug = Helpers.Slugify(name); if (baseSlug == "") baseSlug = "product";
            var slug = baseSlug; var n = 2;
            while (await _db.Products.AnyAsync(x => x.Slug == slug && x.Id != p.Id)) slug = $"{baseSlug}-{n++}";
            p.Slug = slug;
        }
        p.Name = name; p.Type = i.Type; p.CategoryId = i.CategoryId;
        p.Form = Helpers.Clean(i.Form, 50); p.Grade = Helpers.Clean(i.Grade, 100); p.Mfi = Helpers.Clean(i.Mfi, 60);
        p.Density = Helpers.Clean(i.Density, 60); p.Color = Helpers.Clean(i.Color, 60); p.Applications = Helpers.Clean(i.Applications, 1000);
        p.Packaging = Helpers.Clean(i.Packaging, 200); p.MinOrderQty = Helpers.Clean(i.MinOrderQty, 100); p.Price = Helpers.Clean(i.Price, 100);
        p.ShortDescription = Helpers.Clean(i.ShortDescription, 300); p.Description = Helpers.Clean(i.Description, 8000);
        p.IsFeatured = i.IsFeatured; p.IsActive = i.IsActive; p.UpdatedAt = DateTime.UtcNow;
        return null;
    }

    [HttpPost("products")]
    public async Task<IActionResult> CreateProduct(ProductIn input)
    {
        var max = _ctx.Tenant!.Plan?.MaxProducts ?? 0;
        if (max > 0 && await _db.Products.CountAsync() >= max)
            return BadRequest(new { error = $"Your plan allows {max} products. Upgrade your plan to add more." });
        var p = new Product();
        var err = await Apply(p, input);
        if (err != null) return BadRequest(new { error = err });
        _db.Products.Add(p);
        await _db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpPut("products/{id:int}")]
    public async Task<IActionResult> UpdateProduct(int id, ProductIn input)
    {
        var p = await _db.Products.FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return NotFound();
        var err = await Apply(p, input);
        if (err != null) return BadRequest(new { error = err });
        await _db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpDelete("products/{id:int}")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var p = await _db.Products.Include(x => x.Images).FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return NotFound();
        foreach (var img in p.Images) _images.Delete(img.FilePath);
        _db.Products.Remove(p);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }

    [HttpPost("products/{id:int}/images")]
    [RequestSizeLimit(30 * 1024 * 1024)]
    public async Task<IActionResult> UploadImages(int id, [FromForm] List<IFormFile> files)
    {
        var p = await _db.Products.Include(x => x.Images).FirstOrDefaultAsync(x => x.Id == id);
        if (p == null) return NotFound();
        if (p.Images.Count + files.Count > 10) return BadRequest(new { error = "A product can have up to 10 images." });
        var order = p.Images.Count == 0 ? 0 : p.Images.Max(i => i.SortOrder) + 1;
        var errors = new List<string>();
        foreach (var f in files)
        {
            var (path, error) = await _images.SaveAsync(_db.CurrentTenantId, f);
            if (path == null) { errors.Add($"{f.FileName}: {error}"); continue; }
            _db.ProductImages.Add(new ProductImage { ProductId = p.Id, FilePath = path, SortOrder = order++ });
        }
        p.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        var images = await _db.ProductImages.Where(i => i.ProductId == id).OrderBy(i => i.SortOrder).ToListAsync();
        return Ok(new { images, errors });
    }

    [HttpDelete("products/{id:int}/images/{imageId:int}")]
    public async Task<IActionResult> DeleteImage(int id, int imageId)
    {
        var img = await _db.ProductImages.FirstOrDefaultAsync(i => i.Id == imageId && i.ProductId == id);
        if (img == null) return NotFound();
        _images.Delete(img.FilePath);
        _db.ProductImages.Remove(img);
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }

    [HttpPost("products/{id:int}/images/{imageId:int}/primary")]
    public async Task<IActionResult> MakePrimary(int id, int imageId)
    {
        var imgs = await _db.ProductImages.Where(i => i.ProductId == id).OrderBy(i => i.SortOrder).ToListAsync();
        var target = imgs.FirstOrDefault(i => i.Id == imageId);
        if (target == null) return NotFound();
        imgs.Remove(target); imgs.Insert(0, target);
        for (var n = 0; n < imgs.Count; n++) imgs[n].SortOrder = n;
        await _db.SaveChangesAsync();
        return Ok(new { ok = true });
    }
}
