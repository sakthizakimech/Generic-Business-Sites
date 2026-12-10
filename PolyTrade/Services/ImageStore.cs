namespace PolyTrade.Services;

/// <summary>Saves uploaded images under {DataDir}/uploads/{tenantId}/ and serves them from /uploads/...</summary>
public class ImageStore
{
    private static readonly Dictionary<string, byte[][]> Signatures = new()
    {
        [".jpg"] = new[] { new byte[] { 0xFF, 0xD8, 0xFF } },
        [".jpeg"] = new[] { new byte[] { 0xFF, 0xD8, 0xFF } },
        [".png"] = new[] { new byte[] { 0x89, 0x50, 0x4E, 0x47 } },
        [".webp"] = new[] { "RIFF"u8.ToArray() },
        [".gif"] = new[] { "GIF8"u8.ToArray() },
    };
    public const long MaxBytes = 5 * 1024 * 1024;

    public string Root { get; }
    public ImageStore(string root) { Root = root; Directory.CreateDirectory(root); }

    public async Task<(string? path, string? error)> SaveAsync(int tenantId, IFormFile file)
    {
        if (file.Length == 0) return (null, "Empty file.");
        if (file.Length > MaxBytes) return (null, "Image must be 5 MB or smaller.");
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!Signatures.TryGetValue(ext, out var sigs)) return (null, "Only JPG, PNG, WEBP or GIF images are allowed.");

        var head = new byte[8];
        await using (var s = file.OpenReadStream()) { _ = await s.ReadAsync(head); }
        if (!sigs.Any(sig => head.Take(sig.Length).SequenceEqual(sig))) return (null, "File content is not a valid image.");

        var dir = Path.Combine(Root, tenantId.ToString());
        Directory.CreateDirectory(dir);
        var name = Guid.NewGuid().ToString("N")[..16] + ext;
        await using (var fs = File.Create(Path.Combine(dir, name))) { await file.CopyToAsync(fs); }
        return ($"/uploads/{tenantId}/{name}", null);
    }

    public void Delete(string? publicPath)
    {
        if (string.IsNullOrEmpty(publicPath) || !publicPath.StartsWith("/uploads/")) return;
        var full = Path.GetFullPath(Path.Combine(Root, publicPath["/uploads/".Length..]));
        if (full.StartsWith(Path.GetFullPath(Root)) && File.Exists(full)) File.Delete(full);
    }
}
