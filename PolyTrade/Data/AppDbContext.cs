using Microsoft.EntityFrameworkCore;
using PolyTrade.Models;
using PolyTrade.Tenancy;

namespace PolyTrade.Data;

public class AppDbContext : DbContext
{
    private readonly TenantContext? _tenant;

    public AppDbContext(DbContextOptions<AppDbContext> options, TenantContext? tenant = null) : base(options)
    {
        _tenant = tenant;
    }

    /// <summary>Tenant whose rows are visible. -1 = none (platform host), so tenant tables appear empty.</summary>
    public int CurrentTenantId => _tenant?.Tenant?.Id ?? -1;

    public DbSet<Plan> Plans => Set<Plan>();
    public DbSet<Tenant> Tenants => Set<Tenant>();
    public DbSet<SubscriptionPayment> SubscriptionPayments => Set<SubscriptionPayment>();
    public DbSet<PaymentOrder> PaymentOrders => Set<PaymentOrder>();
    public DbSet<User> Users => Set<User>();
    public DbSet<SiteProfile> SiteProfiles => Set<SiteProfile>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductImage> ProductImages => Set<ProductImage>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Enquiry> Enquiries => Set<Enquiry>();
    public DbSet<Visit> Visits => Set<Visit>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Plan>().Property(p => p.PriceYearly).HasConversion<double>();
        b.Entity<SubscriptionPayment>().Property(p => p.Amount).HasConversion<double>();

        b.Entity<Tenant>().HasIndex(t => t.Slug).IsUnique();
        b.Entity<Tenant>().HasIndex(t => t.CustomDomain).IsUnique();
        b.Entity<Tenant>().HasOne(t => t.Profile).WithOne().HasForeignKey<SiteProfile>(p => p.TenantId);

        b.Entity<User>().HasIndex(u => new { u.TenantId, u.Email }).IsUnique();

        b.Entity<Category>().HasIndex(c => new { c.TenantId, c.Slug }).IsUnique();
        b.Entity<Product>().HasIndex(p => new { p.TenantId, p.Slug }).IsUnique();
        b.Entity<Product>().HasIndex(p => new { p.TenantId, p.Type, p.IsActive });
        b.Entity<Product>().HasOne(p => p.Category).WithMany().OnDelete(DeleteBehavior.SetNull);
        b.Entity<Product>().HasMany(p => p.Images).WithOne().HasForeignKey(i => i.ProductId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Enquiry>().HasOne(e => e.Product).WithMany().OnDelete(DeleteBehavior.SetNull);
        b.Entity<Enquiry>().HasOne(e => e.Customer).WithMany().OnDelete(DeleteBehavior.SetNull);
        b.Entity<Enquiry>().HasIndex(e => new { e.TenantId, e.CreatedAt });
        b.Entity<Visit>().HasIndex(v => new { v.TenantId, v.VisitedAt });

        // SQLite has no time zone: every DateTime we store is UTC, so mark it as UTC when read back.
        var utc = new Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTime, DateTime>(
            v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        foreach (var et in b.Model.GetEntityTypes())
            foreach (var prop in et.GetProperties().Where(p => p.ClrType == typeof(DateTime)))
                prop.SetValueConverter(utc);

        // Every trader only ever sees their own rows.
        b.Entity<SiteProfile>().HasQueryFilter(e => e.TenantId == CurrentTenantId);
        b.Entity<Category>().HasQueryFilter(e => e.TenantId == CurrentTenantId);
        b.Entity<Product>().HasQueryFilter(e => e.TenantId == CurrentTenantId);
        b.Entity<ProductImage>().HasQueryFilter(e => e.TenantId == CurrentTenantId);
        b.Entity<Customer>().HasQueryFilter(e => e.TenantId == CurrentTenantId);
        b.Entity<Enquiry>().HasQueryFilter(e => e.TenantId == CurrentTenantId);
        b.Entity<Visit>().HasQueryFilter(e => e.TenantId == CurrentTenantId);
    }

    public override Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        foreach (var entry in ChangeTracker.Entries<ITenantEntity>())
        {
            if (entry.State == EntityState.Added && entry.Entity.TenantId == 0)
            {
                if (CurrentTenantId <= 0)
                    throw new InvalidOperationException("Cannot save tenant data without a tenant.");
                entry.Entity.TenantId = CurrentTenantId;
            }
            else if (entry.State is EntityState.Modified or EntityState.Deleted
                     && CurrentTenantId > 0 && entry.Entity.TenantId != CurrentTenantId)
            {
                throw new InvalidOperationException("Cross-tenant write blocked.");
            }
        }
        return base.SaveChangesAsync(ct);
    }
}
