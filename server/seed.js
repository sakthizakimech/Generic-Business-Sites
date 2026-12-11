import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { get, insert, run, update } from './db.js'
import { addYears, nowIso, randomToken, slugify } from './util.js'
import { createTenant, getPlan } from './services.js'

export function seed() {
  if (!get('SELECT 1 FROM plans LIMIT 1')) {
    insert('plans', { name: 'Starter', sortOrder: 1, priceYearly: 4999, maxProducts: 25, allowCustomDomain: 0, isActive: 1, currency: 'INR',
      description: 'Get your business online',
      features: 'Professional website\nUp to 25 products\nEnquiry & contact forms\nVisitor statistics\nMobile friendly' })
    insert('plans', { name: 'Business', sortOrder: 2, priceYearly: 9999, maxProducts: 200, allowCustomDomain: 1, isActive: 1, currency: 'INR',
      description: 'Most popular for traders',
      features: 'Everything in Starter\nUse your own domain\nUp to 200 products\nCustomer management\nEnquiry export to Excel' })
    insert('plans', { name: 'Enterprise', sortOrder: 3, priceYearly: 19999, maxProducts: 0, allowCustomDomain: 1, isActive: 1, currency: 'INR',
      description: 'For large distributors',
      features: 'Everything in Business\nUnlimited products\nPriority support\nHelp with product upload' })
  }

  if (!get(`SELECT 1 FROM users WHERE role = 'SuperAdmin'`)) {
    const generated = !config.seed.superPassword
    const pwd = config.seed.superPassword || randomToken(6)
    insert('users', { tenantId: null, email: config.seed.superEmail, name: 'Super User', role: 'SuperAdmin', passwordHash: bcrypt.hashSync(pwd, 10), createdAt: nowIso() })
    console.log(`\n  Super user created: ${config.seed.superEmail} / ${generated ? pwd : '(password from SUPER_ADMIN_PASSWORD)'}\n  Change the password after first login.\n`)
  }

  if (config.seed.demo && !get(`SELECT 1 FROM tenants WHERE slug = 'demo'`)) {
    const plan = getPlan(get('SELECT id FROM plans ORDER BY sortOrder LIMIT 1 OFFSET 1').id)
    const tenantId = createTenant({ company: 'Sri Polymers & Co.', slug: 'demo', ownerName: 'Demo Owner', email: 'demo@example.com',
      phone: '+91 98765 43210', password: 'demo12345', plan, endsAt: addYears(nowIso(), 1), isTrial: false, amount: 0, method: 'Manual' })
    update('siteProfiles', {
      address: 'Plot 12, SIDCO Industrial Estate, Ambattur, Chennai 600098, Tamil Nadu, India',
      yearsInBusiness: 15, clientsServed: 350, tonnesPerMonth: 1200, gstNo: '33ABCDE1234F1Z5',
      certifications: 'ISO 9001:2015\nGST Registered\nMSME Udyam Registered',
      mission: 'To supply consistent, quality-tested polymers at fair prices, and to grow the use of recycled plastics in Indian manufacturing.',
    }, 'tenantId = ?', tenantId)
    const cat = (s) => get('SELECT id FROM categories WHERE tenantId = ? AND slug = ?', tenantId, s)?.id ?? null
    const P = (name, type, c, form, grade, mfi, density, color, applications, featured, shortDescription) => insert('products', {
      tenantId, name, slug: slugify(name), type, categoryId: cat(c), form, grade, mfi, density, color, applications, isFeatured: featured, isActive: 1,
      packaging: '25 kg HDPE / PP woven bags', minOrderQty: '1 MT', shortDescription, viewCount: 0, createdAt: nowIso(), updatedAt: nowIso(),
      description: shortDescription + '\n\nEvery lot is checked for MFI, moisture and contamination before dispatch. Test certificates (COA) are available on request. Pan-India delivery by road; export enquiries welcome.' })
    P('PP Injection Moulding Grade (Homopolymer)', 'Virgin', 'pp-polypropylene', 'Granules', 'H110MA', '11 g/10 min', '0.905 g/cm³', 'Natural', 'Household articles, caps & closures, thin-wall containers', true, 'Prime homopolymer polypropylene for general purpose injection moulding with good stiffness and gloss.')
    P('PP Raffia Grade', 'Virgin', 'pp-polypropylene', 'Granules', 'H030SG', '3.4 g/10 min', '0.905 g/cm³', 'Natural', 'Woven sacks, FIBC bags, tapes, twine', false, 'Raffia grade PP with excellent draw-down and tape strength for woven sack manufacturing.')
    P('Recycled PP Granules – Black', 'Recycled', 'pp-polypropylene', 'Granules', 'RPP-BLK-01', '8–12 g/10 min', '0.91 g/cm³', 'Black', 'Buckets, crates, automotive parts, furniture', true, 'Washed and re-extruded post-industrial PP granules. Consistent MFI, low ash, ideal for cost-effective moulding.')
    P('HDPE Blow Moulding Grade', 'Virgin', 'hdpe', 'Granules', 'B5401', '0.35 g/10 min (190°C/5kg)', '0.954 g/cm³', 'Natural', 'Jerry cans, bottles, containers up to 30 L', true, 'High-density polyethylene with excellent ESCR for blow moulded containers.')
    P('HDPE Pipe Grade PE100', 'Virgin', 'hdpe', 'Granules', 'P6006', '0.22 g/10 min (190°C/5kg)', '0.959 g/cm³', 'Black', 'Water & gas pipes, sprinkler pipes', false, 'Pre-compounded black PE100 for pressure pipes conforming to IS 4984.')
    P('Recycled HDPE Granules – Natural', 'Recycled', 'hdpe', 'Granules', 'RHD-NAT-02', '0.5–1 g/10 min', '0.95 g/cm³', 'Natural / Off-white', 'Pipes, crates, dustbins, blow moulding', false, 'Clean recycled HDPE from milk-pouch and container scrap, double filtered.')
    P('HDPE Regrind – Mixed Colour', 'Recycled', 'hdpe', 'Regrind', 'RHD-MIX', 'Varies by lot', '0.95 g/cm³', 'Mixed', 'Pallets, tiles, low-cost moulding', false, 'Washed and ground HDPE regrind, lot-wise MFI report provided.')
    P('LDPE Film Grade', 'Virgin', 'ldpe', 'Granules', '1070LA17', '7 g/10 min', '0.918 g/cm³', 'Natural', 'Lamination, extrusion coating', false, 'Low-density polyethylene for extrusion coating and lamination of paper and fabric.')
    P('Recycled LDPE Granules – Milky', 'Recycled', 'ldpe', 'Granules', 'RLD-MLK', '1–2 g/10 min', '0.92 g/cm³', 'Milky', 'Garbage bags, carry bags, agri film', true, 'Recycled LDPE from post-industrial film with good bubble stability.')
    P('LLDPE Film Grade (Butene)', 'Virgin', 'lldpe', 'Granules', 'F18010', '1 g/10 min', '0.918 g/cm³', 'Natural', 'Packaging film, liners, stretch film', false, 'Butene LLDPE with good toughness and puncture resistance for blown film.')
    P('PVC Resin K-67', 'Virgin', 'pvc', 'Powder', 'S-67', 'K-value 66–68', '0.52 g/cm³ (bulk)', 'White', 'Pipes, profiles, fittings, sheets', true, 'Suspension PVC resin for rigid pipes and profiles.')
    P('Recycled PET Flakes – Clear', 'Recycled', 'pet', 'Flakes', 'rPET-CLR', 'IV 0.72–0.78 dl/g', '1.38 g/cm³', 'Clear', 'Polyester fibre, strapping, sheets', false, 'Hot-washed bottle-grade PET flakes, PVC & label free.')
    P('ABS General Purpose', 'Virgin', 'abs', 'Granules', 'GP-22', '20 g/10 min (220°C/10kg)', '1.04 g/cm³', 'Natural', 'Appliance housings, automotive interiors, toys', false, 'Balanced impact and flow ABS for general injection moulding.')
    P('HIPS Injection Grade', 'Virgin', 'ps-hips', 'Granules', 'HI-425', '4.5 g/10 min', '1.04 g/cm³', 'Natural', 'Refrigerator liners, disposables, packaging', false, 'High-impact polystyrene with good processability.')
    for (const [companyName, city] of [['Lakshmi Plast Industries', 'Coimbatore'], ['Ganesh Pipes Pvt Ltd', 'Hosur'], ['Unity Packaging', 'Bengaluru'], ['Sakthi Moulders', 'Madurai']])
      insert('customers', { tenantId, companyName, city, showOnWebsite: 1, createdAt: nowIso() })
    console.log('  Demo customer website created: /demo  (admin: demo@example.com / demo12345)\n')
  }
}
