# PolyTrade Cloud: websites for plastic raw material traders (SaaS)

One app (ASP.NET Core 8 + Vue 3 + SQLite) that hosts **many customers' websites**. You onboard each customer yourself, sell them a **yearly subscription**, and each customer can use **their own domain**.

| Role | Where | What they do |
|---|---|---|
| **Super user (you)** | `yourplatform.com` (opens `/super`) | **Add customers** (business details, admin login, sub-domain / own domain, plan, years paid), record renewals, suspend, reset passwords, edit plans, see revenue |
| **Admin (customer who bought the website)** | `acme.yourplatform.com/admin` or `www.acmepolymers.com/admin` | Products (virgin / recycled), categories, enquiries, their own buyers list, website settings, domain, subscription status |
| **User (public visitor)** | `acme.yourplatform.com` or `www.acmepolymers.com` | Home, products with filters, product detail + specs, about, contact, WhatsApp, enquiry forms |

There is **no public sign-up**: the platform domain only shows the super user login.

## Run it on your computer

Needs **.NET 8 SDK** and **Node.js 18+**.

```bash
cd PolyTrade
dotnet run
```

The first run installs the front-end packages and builds the Vue app automatically. Then open:

| URL | What |
|---|---|
| http://localhost:5000 | Super user login: `owner@example.com` / `ChangeMe@123` |
| http://localhost:5000/?site=demo | Demo trader website (Sri Polymers & Co.) |
| http://localhost:5000/admin?site=demo | Demo trader admin: `demo@example.com` / `demo12345` |
| http://demo.localtest.me:5000 | Same demo site on a real sub-domain (`*.localtest.me` always points to your computer) |

`?site=xyz` previews any trader on localhost. `?site=-` goes back to the platform.

**Front-end hot reload (optional):** run `dotnet run` in one terminal and `cd ClientApp && npm run dev` in another, then open http://demo.localtest.me:5173.

## How it works

- **One database, isolated data.** Every product, enquiry, customer and visit row has a `TenantId`. EF Core global filters make sure a trader only ever sees their own rows, and cross-tenant writes are blocked in `SaveChanges`.
- **Which site to show** is decided from the domain (`Tenancy/TenantMiddleware.cs`): platform domain → your SaaS; `slug.platform` → that trader; any other verified domain → the trader who owns it.
- **Logins are tied to a site.** A trader's token is refused on another trader's site, and the super admin only works on the platform domain.
- **Subscriptions.** Each trader has a plan and a "paid until" date. After expiry plus a grace period (default 7 days) the public site shows "temporarily unavailable". The trader can still log in and renew. Renewing early stacks a year on top of the remaining time.
- **Payments.**
  - *Manual (works now):* the trader pays by UPI or bank transfer, then you open **Super → Traders → Record payment**. The subscription is extended and recorded.
  - *Online (Razorpay):* add `Razorpay:KeyId` / `KeySecret`. The trader's **Subscription** page then shows Pay buttons. The order is created on the server and the payment signature is verified before the plan is extended.
- **Custom domains** (Business and Enterprise plans). You can set the domain when adding the customer (or later on the customer page), or the customer enters `acmepolymers.com` and gets 3 DNS records: a TXT record proving ownership, a CNAME for `www`, and an A record or forward for the bare domain. **Check DNS & connect** verifies the TXT record. Caddy then issues a free HTTPS certificate automatically (`deploy/Caddyfile`, using the `/api/platform/tls-check` endpoint).
- **Plan limits:** max products and whether a custom domain is allowed are both editable in **Super → Plans**.
- **Visitor statistics:** page views per day, unique visitors and device type (IP addresses are hashed daily, no personal data). A public counter is shown in each site's footer.
- **SEO:** the server injects the right `<title>`, description and OpenGraph tags per trader and per product. `robots.txt` and `sitemap.xml` are generated for each site.
- **Security:** BCrypt passwords, JWT, rate limits on login and forms, a honeypot against spam bots, image type and size checks on upload, and CSV export protected against formula injection.

## Selling it: daily workflow

1. A customer pays you (UPI / bank / cash).
2. **Super → Customers → Add customer**: enter business details, the admin's email and password, the sub-domain (and their own domain if they have one), plan, years paid, amount and payment reference. Or tick "Free trial first".
3. The website is live immediately. The success screen shows the login details with **Send on WhatsApp / Email / Copy** buttons.
4. The customer logs in at `their-site/admin`, adds products, logo, contact details.
5. **Super → Overview** lists renewals due in the next 30 days. When they renew, open the customer → **Record payment**; one year is added.
6. Change prices, features and limits in **Super → Plans** at any time.

## Deploy to production (Linux VPS, about ₹500–1000/month)

1. **Buy your platform domain** (e.g. `yourplatform.com`). In its DNS add:
   - `A  yourplatform.com → <server IP>`
   - `A  *.yourplatform.com → <server IP>` (wildcard, so every trader sub-domain works)
   - `A  sites.yourplatform.com → <server IP>` (the CNAME target traders point to)
2. **Publish** on your PC:
   `cd PolyTrade && dotnet publish -c Release -r linux-x64 --self-contained -o ../out`
3. **Copy** `out/` to `/opt/polytrade/app` on the server and create a `polytrade` user.
4. **Secrets:** copy `deploy/polytrade.env.example` to `/opt/polytrade/polytrade.env`, fill it in and `chmod 600` it. Use a new random `Jwt__Key` and a strong owner password.
5. **Service:** copy `deploy/polytrade.service` to `/etc/systemd/system/`, then run `systemctl enable --now polytrade`.
6. **HTTPS:** install Caddy, copy `deploy/Caddyfile` to `/etc/caddy/Caddyfile` (set your email), then run `systemctl reload caddy`.
7. **Backups:** everything lives in `/opt/polytrade/data` (the `polytrade.db` file and the `uploads/` folder). Back that folder up daily.

Windows server / IIS also works: publish with `-r win-x64`, host it in IIS, and put the settings in `appsettings.Production.json`. You'll need a wildcard certificate for `*.yourplatform.com` and one per custom domain (for example with win-acme). Caddy on Linux is simpler.

## Settings (`appsettings.json`, or environment variables like `Platform__Domain`)

| Setting | Meaning |
|---|---|
| `Platform:Name` | Your SaaS brand name |
| `Platform:Domain` | Your main domain; traders get `slug.<Domain>` |
| `Platform:CnameTarget` / `ServerIp` | Shown to traders when they connect a domain |
| `Platform:PublicScheme` / `PublicPortSuffix` | `https` and empty in production |
| `Platform:TrialDays` / `GraceDays` | Trial length when you tick "Free trial first" / days a site stays up after expiry |
| `Platform:ManualPaymentInstructions` | Your UPI or bank details, shown on the trader billing page |
| `Seed:SuperAdminEmail` / `Password` | Your owner login, created on first start only |
| `Seed:DemoTenant` | Creates the `demo` website (handy for showing to customers) |
| `Smtp:*` | Email for enquiry alerts and sign-ups (Gmail app password, Zoho, etc.) |
| `Razorpay:KeyId` / `KeySecret` | Turns on online payments |
| `DataDir` | Where the database and uploaded images are stored |

## Project layout

```
PolyTrade/                 ← the single app
  Program.cs               start-up, security, SEO meta, sitemap
  Models/Entities.cs       database tables
  Data/                    DbContext (tenant filters), seed data, migrations
  Tenancy/                 domain → trader resolution, login policies
  Services/                JWT, email, Razorpay, DNS check, images, subscriptions
  Controllers/             Site (public), Auth, Platform (TLS check), Admin*, SuperAdmin (onboarding)
  ClientApp/               Vue 3 + Vite + Tailwind source (built into wwwroot automatically)
deploy/                    Caddyfile, systemd service, env example
```

Database changes: edit `Models/Entities.cs`, run `dotnet ef migrations add <Name> -o Data/Migrations`, and the app applies migrations at start-up.
