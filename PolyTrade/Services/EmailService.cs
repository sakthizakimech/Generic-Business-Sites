using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Options;

namespace PolyTrade.Services;

public class SmtpOptions
{
    public string? Host { get; set; }
    public int Port { get; set; } = 587;
    public bool EnableSsl { get; set; } = true;
    public string? User { get; set; }
    public string? Password { get; set; }
    public string From { get; set; } = "noreply@example.com";
    public string FromName { get; set; } = "PolyTrade Cloud";
}

/// <summary>Sends notification emails. If SMTP is not configured it only logs.</summary>
public class EmailService
{
    private readonly SmtpOptions _o;
    private readonly ILogger<EmailService> _log;

    public EmailService(IOptions<SmtpOptions> o, ILogger<EmailService> log) { _o = o.Value; _log = log; }

    public bool IsConfigured => !string.IsNullOrWhiteSpace(_o.Host);

    public void SendInBackground(string to, string subject, string body, string? replyTo = null)
    {
        if (string.IsNullOrWhiteSpace(to)) return;
        if (!IsConfigured)
        {
            _log.LogInformation("SMTP not configured; email to {To} skipped: {Subject}", to, subject);
            return;
        }
        _ = Task.Run(async () =>
        {
            try
            {
                using var client = new SmtpClient(_o.Host, _o.Port) { EnableSsl = _o.EnableSsl };
                if (!string.IsNullOrEmpty(_o.User)) client.Credentials = new NetworkCredential(_o.User, _o.Password);
                using var msg = new MailMessage(new MailAddress(_o.From, _o.FromName), new MailAddress(to))
                { Subject = subject, Body = body, IsBodyHtml = false };
                if (!string.IsNullOrWhiteSpace(replyTo) && MailAddress.TryCreate(replyTo, out var r)) msg.ReplyToList.Add(r);
                await client.SendMailAsync(msg);
            }
            catch (Exception ex) { _log.LogWarning(ex, "Email to {To} failed", to); }
        });
    }
}
