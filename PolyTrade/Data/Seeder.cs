using Microsoft.EntityFrameworkCore;
using PolyTrade.Models;
using PolyTrade.Services;

namespace PolyTrade.Data;

public static class Seeder
{
    public static async Task SeedAsync(AppDbContext db, IConfiguration cfg, ILogger log)
    {
        if (!await db.Plans.AnyAsync())
        {
            db.Plans.AddRange(
                new Plan { Name = "Starter", SortOrder = 1, PriceYearly = 4999, MaxProducts = 25, AllowCustomDomain = false,
                    Description = "Get your business online",
                    Features = "Professional website on a free sub-domain\nUp to 25 products\nEnquiry & contact forms\nVisitor statistics\nMobile friendly" },
                new Plan { Name = "Business", SortOrder = 2, PriceYearly = 9999, MaxProducts = 200, AllowCustomDomain = true,
                    Description = "Most popular for traders",
                    Features = "Everything in Starter\nUse your own domain (free SSL)\nUp to 200 products\nCustomer management\nEnquiry export to Excel" },
                new Plan { Name = "Enterprise", SortOrder = 3, PriceYearly = 19999, MaxProducts = 0, AllowCustomDomain = true,
                    Description = "For large distributors",
                    Features = "Everything in Business\nUnlimited products\nPriority support\nHelp with product upload" });
            await db.SaveChangesAsync();
        }

        if (!await db.Users.AnyAsync(u => u.Role == Roles.SuperAdmin))
        {
            var email = (cfg["Seed:SuperAdminEmail"] ?? "owner@example.com").ToLowerInvariant();
            var pwd = cfg["Seed:SuperAdminPassword"];
            var generated = string.IsNullOrWhiteSpace(pwd);
            if (generated) pwd = Helpers.RandomToken(6);
            db.Users.Add(new User { Email = email, Name = "Platform Owner", Role = Roles.SuperAdmin, PasswordHash = BCrypt.Net.BCrypt.HashPassword(pwd) });
            await db.SaveChangesAsync();
            log.LogWarning("Super admin created: {Email} / {Password}  (change it after first login)", email, generated ? pwd : "(from configuration)");
        }

        if (cfg.GetValue("Seed:DemoTenant", false) && !await db.Tenants.AnyAsync(t => t.Slug == "demo"))
        {
            var plan = await db.Plans.OrderBy(p => p.SortOrder).Skip(1).FirstAsync();
            var t = await TenantFactory.CreateAsync(db, "Sri Polymers & Co.", "demo", "Demo Owner", "demo@example.com", "+91 98765 43210",
                "demo12345", plan, DateTime.UtcNow.AddYears(1), isTrial: false, amount: 0, method: "Manual");
            var profile = await db.SiteProfiles.IgnoreQueryFilters().FirstAsync(p => p.TenantId == t.Id);
            profile.Address = "Plot 12, SIDCO Industrial Estate, Ambattur, Chennai 600098, Tamil Nadu, India";
            profile.YearsInBusiness = 15; profile.ClientsServed = 350; profile.TonnesPerMonth = 1200;
            profile.Certifications = "ISO 9001:2015\nGST Registered\nMSME Udyam Registered";
            profile.GstNo = "33ABCDE1234F1Z5";
            profile.Mission = "To supply consistent, quality-tested polymers at fair prices, and to grow the use of recycled plastics in Indian manufacturing.";

            var cats = await db.Categories.IgnoreQueryFilters().Where(c => c.TenantId == t.Id).ToDictionaryAsync(c => c.Slug, c => c.Id);
            Product P(string name, string type, string cat, string form, string grade, string mfi, string density, string color, string apps, bool featured, string shortDesc) => new()
            {
                TenantId = t.Id, Name = name, Slug = Helpers.Slugify(name), Type = type, CategoryId = cats.GetValueOrDefault(cat),
                Form = form, Grade = grade, Mfi = mfi, Density = density, Color = color, Applications = apps, IsFeatured = featured,
                Packaging = "25 kg HDPE / PP woven bags", MinOrderQty = "1 MT", ShortDescription = shortDesc,
                Description = shortDesc + "\n\nEvery lot is checked for MFI, moisture and contamination before dispatch. Test certificates (COA) are available on request. Pan-India delivery by road; export enquiries welcome."
            };
            db.Products.AddRange(
                P("PP Injection Moulding Grade (Homopolymer)", "Virgin", "pp-polypropylene", "Granules", "H110MA", "11 g/10 min", "0.905 g/cm³", "Natural", "Household articles, caps & closures, thin-wall containers", true, "Prime homopolymer polypropylene for general purpose injection moulding with good stiffness and gloss."),
                P("PP Raffia Grade", "Virgin", "pp-polypropylene", "Granules", "H030SG", "3.4 g/10 min", "0.905 g/cm³", "Natural", "Woven sacks, FIBC bags, tapes, twine", false, "Raffia grade PP with excellent draw-down and tape strength for woven sack manufacturing."),
                P("Recycled PP Granules – Black", "Recycled", "pp-polypropylene", "Granules", "RPP-BLK-01", "8–12 g/10 min", "0.91 g/cm³", "Black", "Buckets, crates, automotive parts, furniture", true, "Washed and re-extruded post-industrial PP granules. Consistent MFI, low ash, ideal for cost-effective moulding."),
                P("HDPE Blow Moulding Grade", "Virgin", "hdpe", "Granules", "B5401", "0.35 g/10 min (190°C/5kg)", "0.954 g/cm³", "Natural", "Jerry cans, bottles, containers up to 30 L", true, "High-density polyethylene with excellent ESCR for blow moulded containers."),
                P("HDPE Pipe Grade PE100", "Virgin", "hdpe", "Granules", "P6006", "0.22 g/10 min (190°C/5kg)", "0.959 g/cm³", "Black", "Water & gas pipes, sprinkler pipes", false, "Pre-compounded black PE100 for pressure pipes conforming to IS 4984."),
                P("Recycled HDPE Granules – Natural", "Recycled", "hdpe", "Granules", "RHD-NAT-02", "0.5–1 g/10 min", "0.95 g/cm³", "Natural / Off-white", "Pipes, crates, dustbins, blow moulding", false, "Clean recycled HDPE from milk-pouch and container scrap, double filtered."),
                P("HDPE Regrind – Mixed Colour", "Recycled", "hdpe", "Regrind", "RHD-MIX", "Varies by lot", "0.95 g/cm³", "Mixed", "Pallets, tiles, low-cost moulding", false, "Washed and ground HDPE regrind, lot-wise MFI report provided."),
                P("LDPE Film Grade", "Virgin", "ldpe", "Granules", "1070LA17", "7 g/10 min", "0.918 g/cm³", "Natural", "Lamination, extrusion coating", false, "Low-density polyethylene for extrusion coating and lamination of paper and fabric."),
                P("Recycled LDPE Granules – Milky", "Recycled", "ldpe", "Granules", "RLD-MLK", "1–2 g/10 min", "0.92 g/cm³", "Milky", "Garbage bags, carry bags, agri film", true, "Recycled LDPE from post-industrial film with good bubble stability."),
                P("LLDPE Film Grade (Butene)", "Virgin", "lldpe", "Granules", "F18010", "1 g/10 min", "0.918 g/cm³", "Natural", "Packaging film, liners, stretch film", false, "Butene LLDPE with good toughness and puncture resistance for blown film."),
                P("PVC Resin K-67", "Virgin", "pvc", "Powder", "S-67", "K-value 66–68", "0.52 g/cm³ (bulk)", "White", "Pipes, profiles, fittings, sheets", true, "Suspension PVC resin for rigid pipes and profiles."),
                P("Recycled PET Flakes – Clear", "Recycled", "pet", "Flakes", "rPET-CLR", "IV 0.72–0.78 dl/g", "1.38 g/cm³", "Clear", "Polyester fibre, strapping, sheets", false, "Hot-washed bottle-grade PET flakes, PVC & label free."),
                P("ABS General Purpose", "Virgin", "abs", "Granules", "GP-22", "20 g/10 min (220°C/10kg)", "1.04 g/cm³", "Natural", "Appliance housings, automotive interiors, toys", false, "Balanced impact and flow ABS for general injection moulding."),
                P("HIPS Injection Grade", "Virgin", "ps-hips", "Granules", "HI-425", "4.5 g/10 min", "1.04 g/cm³", "Natural", "Refrigerator liners, disposables, packaging", false, "High-impact polystyrene with good processability."));
            db.Customers.AddRange(
                new Customer { TenantId = t.Id, CompanyName = "Lakshmi Plast Industries", ContactPerson = "R. Kumar", City = "Coimbatore", Phone = "+91 90000 11111", ShowOnWebsite = true },
                new Customer { TenantId = t.Id, CompanyName = "Ganesh Pipes Pvt Ltd", ContactPerson = "S. Ganesh", City = "Hosur", ShowOnWebsite = true },
                new Customer { TenantId = t.Id, CompanyName = "Unity Packaging", City = "Bengaluru", ShowOnWebsite = true },
                new Customer { TenantId = t.Id, CompanyName = "Sakthi Moulders", City = "Madurai", ShowOnWebsite = true });
            await db.SaveChangesAsync();
            log.LogWarning("Demo trader created: open /?site=demo  — admin login demo@example.com / demo12345");
        }
    }
}
