# BizSites

Websites for any small business, such as beauty parlours, boutiques, clothing stores, hydraulic equipment sellers,
home-made product sellers and plastic traders, sold on yearly subscription.
**Everything is one Node.js app:** the website, the admin panels, the API and the SQLite database.
Set `PLATFORM_NAME` to your own brand name.

| Who | Where | What they do |
|---|---|---|
| **Super user** (you) | `yourplatform.com/super` | Onboard customers, record payments, set plans, suspend or renew sites, connect domains |
| **Admin** (the customer who bought a website) | `yourplatform.com/kaveri/admin` | Products or services, photos, categories, enquiries, customer list, theme, fonts and colours, visitor stats, own domain |
| **User** (public visitor) | `yourplatform.com/kaveri` or `www.kaveriplastics.com` | Browse products, send enquiries, contact page |

There is no public sign-up. Only the super user creates customer websites.

## Business types

When you add a customer you pick their type of business. The type sets the starting point:

- the text on the home and about pages, and the categories
- the detail fields on each item (a salon service has *Duration*; a hydraulic pump has *Pressure rating*)
- the wording: *Products* or *Services* or *Collection*, *Get a Quote* or *Book Appointment* or *Order Now*
- the theme, fonts and brand colour

| Type | Menu label | Main button | Theme · fonts |
|---|---|---|---|
| General business | Products | Enquire Now | Modern · Poppins / Inter |
| Plastic raw materials | Products (Virgin / Recycled) | Get a Quote | Classic · Inter |
| Clothing store | Collection | Shop on WhatsApp | Modern · Montserrat / Lato |
| Boutique & tailoring | Collection (Ready to wear / Custom stitching) | Book Appointment | Elegant · Cormorant Garamond / Lato |
| Beauty parlour & salon | Services | Book Appointment | Elegant · Playfair Display / Poppins |
| Hydraulic & industrial equipment | Products (New / Reconditioned) | Get a Quote | Bold · Oswald / Open Sans |
| Home-made products | Products | Order Now | Modern · Lora / Nunito |

After onboarding, the customer can change all their text, categories, button text, theme, fonts and colour in
**Admin → Website settings**. You can change a customer's type on their page in the super panel.

**Adding a new type** (for example *Restaurant* or *Jewellery*): copy one block in `server/businessTypes.js`,
change the words, then rebuild and restart. No other code changes are needed.

## Themes and fonts

Each customer site has its own look, set in **Admin → Website settings → Look & feel**:

- **Themes:** Classic (dark banner), Modern (light, rounded), Elegant (cream, serif, square buttons), Bold (brand-colour banner, uppercase headings)
- **Fonts:** a heading font and a text font from 14 Google Fonts, including Mukta for Indian languages
- **Brand colour:** any colour

The look applies only to the public website. The admin panels keep a plain, consistent style.
Fonts are loaded from Google Fonts by the visitor's browser.

## Requirements

- **Node.js 22.13 or newer** (24 recommended). The database uses Node's built-in SQLite, so nothing has to be compiled.
- Nothing else: no separate database server.

## Run on your computer

```bash
npm install
npm run build                      # builds the website into dist/
cp .env.example .env               # optional for local testing
SEED_DEMO=true npm start           # http://localhost:3000
```

- Super user: http://localhost:3000/super. On first start the login is printed in the console, or set `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`.
- `SEED_DEMO=true` creates sample websites you can show to prospects. Each admin is at `/<name>/admin`, password `demo12345`:
  - `/demo`: plastic trader (`demo@example.com`)
  - `/demo-salon`: beauty parlour (`demo-salon@example.com`)
  - `/demo-boutique`: boutique (`demo-boutique@example.com`)
  - `/demo-clothing`: clothing store (`demo-clothing@example.com`)
  - `/demo-hydraulics`: hydraulic equipment (`demo-hydraulics@example.com`)
  - `/demo-homemade`: home-made foods (`demo-homemade@example.com`)

For development with live reload, run `npm run dev` (server) and `npm run dev:client` (Vite at :5173).

## Web addresses

`URL_MODE=path` (the default) works on any hosting:

- `yourplatform.com/kaveri`: Kaveri's website
- `yourplatform.com/kaveri/admin`: Kaveri's admin
- `yourplatform.com/super`: you

`URL_MODE=subdomain` gives `kaveri.yourplatform.com` instead. It needs a wildcard DNS record (`*.yourplatform.com`) and wildcard SSL, which simple hosting usually doesn't offer.

**Customer's own domain** (Business and Enterprise plans): when a customer points `kaveriplastics.com` at your server and it is verified, their site opens at `www.kaveriplastics.com` with no `/kaveri` in the address.

## Deploy on Hostinger (Node.js web app)

Use a Hostinger plan that includes **Node.js Web Apps** (Business web hosting or Cloud plans). Plain "Single/Premium" shared hosting cannot run Node.

1. **Upload the code.** In hPanel go to **Websites → Add website → Node.js Apps**. Either connect your GitHub repository or upload this project as a zip (without `node_modules`, `dist` and `data`).
2. **Build settings:**
   - Node version: **22.x or 24.x**
   - Install/build command: `npm install && npm run build`
   - Start command: `npm start` (or entry file `server/index.js`)
3. **Environment variables.** Add these in the app's settings (see `.env.example` for all of them):
   - `NODE_ENV=production`
   - `PUBLIC_URL=https://yourplatform.com`
   - `JWT_SECRET=` a long random text (at least 32 characters)
   - `SUPER_ADMIN_EMAIL=` and `SUPER_ADMIN_PASSWORD=` your login
   - `DATA_DIR=` **a folder outside the app folder**, for example `/home/u123456789/polytrade-data`. The database and uploaded photos live here. If it is inside the app folder, a redeploy can delete it. Ask Hostinger support which persistent path to use if you are unsure.
   - Optional: `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER`, `SMTP_PASSWORD` (a Hostinger email account) so customers get enquiry emails.
4. **Deploy**, then open `https://yourplatform.com/super` and log in.
5. **Add customers:** Customers → Add customer. Choose the type of business, then enter the company, the admin's email and password, the web address (`kaveri`), the plan and the payment. Send them the login details shown on screen.

### Customer's own domain on Hostinger

1. The customer buys `kaveriplastics.com` anywhere.
2. In your hPanel, add it to your Node.js app as an **additional/parked domain (alias)** so Hostinger serves it with SSL. The DNS records to give the customer are shown in hPanel; usually they point the domain's nameservers or A record to Hostinger.
3. In the super panel, open the customer → Custom domain → enter `kaveriplastics.com` and tick **verified**. Or the customer can do it from their admin's Custom domain page using the TXT-record check.

### Updating

Push or upload the new code and redeploy. Your data is safe as long as `DATA_DIR` is outside the app folder. Database changes are applied automatically on start.

## Quick test link on Render (free)

1. Sign in at [render.com](https://render.com) with GitHub.
2. **New → Blueprint**, pick this repository. Render reads `render.yaml`.
3. Enter your `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` when asked, then **Apply**.
4. After the build (about 3 minutes) open `https://<your-app>.onrender.com/super`. The sample sites are at `/demo-salon`, `/demo-boutique` and so on.

On the free plan the data resets when the app restarts, and the first visit after 15 idle minutes takes about 30 seconds. Use it for testing and demos only.

## Other hosting

Any host that runs Node 22.13+ works the same way: install, build, start, set the env vars, keep `DATA_DIR` on persistent storage. On a VPS, run it with systemd or pm2 behind Caddy or Nginx.

## Backups

Everything is in `DATA_DIR`:

- `polytrade.db`: all data
- `uploads/`: photos and logos

Copy that folder regularly. If you copy while the app is running, also copy `polytrade.db-wal` if it exists.

## Subscriptions and payments

- Each customer has a paid-until date. After it passes there are `GRACE_DAYS` (default 7) before the public site shows "temporarily unavailable". The admin can still log in to renew.
- Record UPI, bank or cash payments in the super panel (customer → Record payment). Renewing early adds the time on top of what is left.
- Online renewal by customers: set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. Without them, customers see your `MANUAL_PAYMENT_INSTRUCTIONS`.
- Plans (Starter / Business / Enterprise) and prices can be changed in the super panel → Plans & pricing.

## Project layout

```
server/             Node.js (Express) app
  index.js          entry point: static files, API, SEO tags, SPA fallback
  tenancy.js        works out which customer a request is for
  businessTypes.js  business types, themes and fonts (add new types here)
  db.js             SQLite (node:sqlite) and migrations
  routes/           site (public), auth, admin (customer), super (you)
client/             Vue 3 + Tailwind source
dist/               built website (made by `npm run build`)
data/               database and uploads (default DATA_DIR)
```
