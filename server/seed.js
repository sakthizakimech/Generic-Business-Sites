import bcrypt from 'bcryptjs'
import { config } from './config.js'
import { get, insert, run, update } from './db.js'
import { addYears, nowIso, randomToken, slugify } from './util.js'
import { createTenant, getPlan } from './services.js'

export function seed() {
  if (!get('SELECT 1 FROM plans LIMIT 1')) {
    insert('plans', { name: 'Starter', sortOrder: 1, priceYearly: 4999, maxProducts: 25, allowCustomDomain: 0, isActive: 1, currency: 'INR',
      description: 'Get your business online',
      features: 'Professional website\nUp to 25 products or services\nEnquiry & contact forms\nVisitor statistics\nMobile friendly' })
    insert('plans', { name: 'Business', sortOrder: 2, priceYearly: 9999, maxProducts: 200, allowCustomDomain: 1, isActive: 1, currency: 'INR',
      description: 'Most popular',
      features: 'Everything in Starter\nUse your own domain\nUp to 200 products or services\nCustomer management\nEnquiry export to Excel' })
    insert('plans', { name: 'Enterprise', sortOrder: 3, priceYearly: 19999, maxProducts: 0, allowCustomDomain: 1, isActive: 1, currency: 'INR',
      description: 'For larger businesses',
      features: 'Everything in Business\nUnlimited products or services\nPriority support\nHelp with uploading your items' })
  }

  if (!get(`SELECT 1 FROM users WHERE role = 'SuperAdmin'`)) {
    const generated = !config.seed.superPassword
    const pwd = config.seed.superPassword || randomToken(6)
    insert('users', { tenantId: null, email: config.seed.superEmail, name: 'Super User', role: 'SuperAdmin', passwordHash: bcrypt.hashSync(pwd, 10), createdAt: nowIso() })
    console.log(`\n  Super user created: ${config.seed.superEmail} / ${generated ? pwd : '(password from SUPER_ADMIN_PASSWORD)'}\n  Change the password after first login.\n`)
  }

  if (config.seed.demo) for (const d of DEMOS) seedDemo(d)
}

/** Creates one sample website (admin login: <slug>@example.com / demo12345). */
function seedDemo(d) {
  if (get('SELECT 1 FROM tenants WHERE slug = ?', d.slug)) return
  const plan = getPlan(get('SELECT id FROM plans ORDER BY sortOrder LIMIT 1 OFFSET 1').id)
  const email = d.slug === 'demo' ? 'demo@example.com' : `${d.slug}@example.com`
  const tenantId = createTenant({ businessType: d.type, company: d.company, slug: d.slug, ownerName: 'Demo Owner', email,
    phone: d.phone, password: 'demo12345', plan, endsAt: addYears(nowIso(), 1), isTrial: false, amount: 0, method: 'Manual' })
  update('siteProfiles', d.profile, 'tenantId = ?', tenantId)
  const cat = (name) => get('SELECT id FROM categories WHERE tenantId = ? AND name = ?', tenantId, name)?.id ?? null
  for (const [name, category, type, price, shortDescription, specs, tags, featured] of d.items) {
    insert('products', {
      tenantId, name, slug: slugify(name), type: type || '', categoryId: cat(category), price: price || null, shortDescription,
      description: shortDescription + (d.more ? '\n\n' + d.more : ''), applications: tags || null,
      specs: JSON.stringify(Object.entries(specs || {}).map(([label, value]) => ({ label, value }))),
      isFeatured: featured ? 1 : 0, isActive: 1, viewCount: 0, createdAt: nowIso(), updatedAt: nowIso(),
    })
  }
  for (const [companyName, city] of d.clients || []) insert('customers', { tenantId, companyName, city, showOnWebsite: 1, createdAt: nowIso() })
  console.log(`  Sample website: /${d.slug}  (admin: ${email} / demo12345)`)
}

const DEMOS = [
  {
    slug: 'demo', type: 'plastics', company: 'Sri Polymers & Co.', phone: '+91 98765 43210',
    profile: { address: 'Plot 12, SIDCO Industrial Estate, Ambattur, Chennai 600098, Tamil Nadu', yearsInBusiness: 15, clientsServed: 350,
      statValue: '1,200 MT', gstNo: '33ABCDE1234F1Z5', certifications: 'ISO 9001:2015\nGST Registered\nMSME Udyam Registered',
      mission: 'To supply consistent, quality-tested polymers at fair prices, and to grow the use of recycled plastics in Indian manufacturing.' },
    more: 'Every lot is checked for MFI, moisture and contamination before dispatch. Test certificates (COA) are available on request.',
    items: [
      ['PP Injection Moulding Grade (Homopolymer)', 'PP (Polypropylene)', 'Virgin', '', 'Prime homopolymer polypropylene for general purpose injection moulding with good stiffness and gloss.', { Form: 'Granules', Grade: 'H110MA', 'Melt Flow Index (MFI)': '11 g/10 min', Density: '0.905 g/cm³', Packaging: '25 kg bags', 'Minimum order': '1 MT' }, 'Household articles, caps & closures, thin-wall containers', true],
      ['PP Raffia Grade', 'PP (Polypropylene)', 'Virgin', '', 'Raffia grade PP with excellent draw-down and tape strength for woven sack manufacturing.', { Form: 'Granules', Grade: 'H030SG', 'Melt Flow Index (MFI)': '3.4 g/10 min' }, 'Woven sacks, FIBC bags, tapes'],
      ['Recycled PP Granules – Black', 'PP (Polypropylene)', 'Recycled', '₹ 62/kg', 'Washed and re-extruded post-industrial PP granules. Consistent MFI, low ash.', { Form: 'Granules', 'Melt Flow Index (MFI)': '8–12 g/10 min', Colour: 'Black' }, 'Buckets, crates, furniture', true],
      ['HDPE Blow Moulding Grade', 'HDPE', 'Virgin', '', 'High-density polyethylene with excellent ESCR for blow moulded containers.', { Form: 'Granules', Grade: 'B5401', Density: '0.954 g/cm³' }, 'Jerry cans, bottles, containers', true],
      ['Recycled HDPE Granules – Natural', 'HDPE', 'Recycled', '', 'Clean recycled HDPE from milk-pouch and container scrap, double filtered.', { Form: 'Granules', Colour: 'Natural' }, 'Pipes, crates, dustbins'],
      ['LDPE Film Grade', 'LDPE', 'Virgin', '', 'Low-density polyethylene for extrusion coating and lamination.', { Form: 'Granules', Grade: '1070LA17' }, 'Lamination, extrusion coating'],
      ['Recycled LDPE Granules – Milky', 'LDPE', 'Recycled', '', 'Recycled LDPE from post-industrial film with good bubble stability.', { Form: 'Granules', Colour: 'Milky' }, 'Garbage bags, carry bags', true],
      ['PVC Resin K-67', 'PVC', 'Virgin', '', 'Suspension PVC resin for rigid pipes and profiles.', { Form: 'Powder', Grade: 'S-67' }, 'Pipes, profiles, fittings', true],
    ],
    clients: [['Lakshmi Plast Industries', 'Coimbatore'], ['Ganesh Pipes Pvt Ltd', 'Hosur'], ['Unity Packaging', 'Bengaluru']],
  },
  {
    slug: 'demo-salon', type: 'beauty', company: 'Glow Beauty Studio', phone: '+91 98400 11223',
    profile: { address: '2nd Floor, 14 Usman Road, T. Nagar, Chennai 600017', yearsInBusiness: 8, clientsServed: 5000, statValue: '40+',
      openingHours: 'Mon – Sat: 10 am – 8 pm\nSunday: 10 am – 2 pm', certifications: 'Certified beauticians\nGovernment registered' },
    items: [
      ['Bridal Makeup (HD)', 'Bridal', '', 'From ₹ 15,000', 'Long-lasting HD bridal makeup with hairstyling, draping and trial session.', { Duration: '3 hours', 'Products used': 'MAC, Huda Beauty', 'Home service': 'Available' }, 'Makeup, hairstyle, saree draping', true],
      ['Party Makeup', 'Makeup', '', '₹ 2,500', 'Glamorous party look with lashes and hairstyling.', { Duration: '1 hour' }, 'Makeup, lashes, hairstyle', true],
      ['Gold Facial', 'Skin & Facial', '', '₹ 1,200', 'Brightening gold facial for instant glow.', { Duration: '60 minutes', 'Suitable for': 'All skin types' }, 'Cleansing, scrub, massage, mask', true],
      ['Hair Spa', 'Hair', '', '₹ 900', 'Deep conditioning hair spa for smooth, frizz-free hair.', { Duration: '45 minutes', 'Products used': "L'Oréal" }, 'Wash, mask, steam, massage', true],
      ['Global Hair Colour', 'Hair', '', 'From ₹ 2,800', 'Ammonia-free global colour by expert colourists.', { Duration: '2 hours' }, 'Consultation, colour, wash'],
      ['Full Arms Waxing', 'Waxing & Threading', '', '₹ 450', 'Gentle Rica wax for smooth skin.', { Duration: '20 minutes' }],
      ['Gel Manicure', 'Nails', '', '₹ 800', 'Chip-free gel polish that lasts up to three weeks.', { Duration: '40 minutes' }],
      ['Pre-Bridal Package (5 sittings)', 'Bridal', '', '₹ 9,999', 'Facials, body polishing, hair spa and more before your wedding.', { Duration: '5 visits' }, 'Facials, body polishing, hair spa', true],
    ],
  },
  {
    slug: 'demo-boutique', type: 'boutique', company: 'Aaradhya Designer Boutique', phone: '+91 99620 44556',
    profile: { address: '45 Anna Nagar 2nd Avenue, Chennai 600040', yearsInBusiness: 6, clientsServed: 1200, statValue: '3,000+',
      openingHours: 'Mon – Sat: 10:30 am – 8:30 pm\nSunday: By appointment' },
    items: [
      ['Aari Work Bridal Blouse', 'Blouses', 'Custom stitching', 'From ₹ 4,500', 'Hand-embroidered Aari work blouse designed to match your wedding saree.', { Fabric: 'Raw silk', Work: 'Aari, stone work', 'Delivery time': '10–14 days' }, 'Wedding, reception', true],
      ['Pastel Bridal Lehenga', 'Lehengas', 'Custom stitching', 'From ₹ 28,000', 'Soft pastel lehenga with zardosi and sequin work.', { Fabric: 'Organza', Work: 'Zardosi, sequins', 'Delivery time': '3–4 weeks' }, 'Wedding, engagement', true],
      ['Designer Anarkali Gown', 'Gowns', 'Ready to wear', '₹ 6,800', 'Floor-length georgette Anarkali with mirror work.', { Fabric: 'Georgette', Sizes: 'S – XXL' }, 'Festive, party', true],
      ['Cotton Kurti Set', 'Salwar & Kurtis', 'Ready to wear', '₹ 1,850', 'Hand block printed cotton kurti with palazzo and dupatta.', { Fabric: 'Cotton', Sizes: 'S – 3XL' }, 'Daily wear, office'],
      ['Kids Pattu Pavadai', 'Kids Wear', 'Custom stitching', 'From ₹ 2,200', 'Traditional silk pavadai stitched to fit.', { Fabric: 'Silk', 'Delivery time': '5–7 days' }, 'Festivals, functions', true],
      ['Saree Blouse Alteration', 'Alterations', 'Custom stitching', 'From ₹ 250', 'Perfect-fit alterations for blouses and dresses.', { 'Delivery time': '2–3 days' }],
    ],
  },
  {
    slug: 'demo-clothing', type: 'clothing', company: 'Trendz Family Fashion', phone: '+91 97890 33445',
    profile: { address: '88 Cross Cut Road, Gandhipuram, Coimbatore 641012', yearsInBusiness: 12, clientsServed: 20000, statValue: '2,500+',
      openingHours: 'All days: 9:30 am – 9:30 pm' },
    items: [
      ["Men's Linen Shirt", 'Men', '', '₹ 1,299', 'Breathable pure linen shirt for summer.', { Fabric: 'Linen', Sizes: 'M, L, XL, XXL', Fit: 'Regular' }, 'Office wear, casual', true],
      ['Slim Fit Stretch Jeans', 'Men', '', '₹ 1,499', 'Comfort stretch denim in dark blue.', { Fabric: 'Denim', Sizes: '30 – 38', Fit: 'Slim' }, 'Daily wear', true],
      ['Rayon Printed Kurti', 'Women', '', '₹ 799', 'Flowy printed kurti, perfect for daily wear.', { Fabric: 'Rayon', Sizes: 'S – XXL' }, 'Daily wear, office', true],
      ['Kanchipuram Silk Saree', 'Ethnic Wear', '', '₹ 8,999', 'Pure silk saree with traditional zari border.', { Fabric: 'Pure silk', Colours: 'Maroon, Green, Navy' }, 'Wedding, festive', true],
      ['Kids Party Frock', 'Kids', '', '₹ 999', 'Net party frock with satin lining.', { Sizes: '2 – 10 years' }, 'Party, birthday'],
      ['Ladies Western Top', 'Western Wear', '', '₹ 649', 'Trendy crepe top with puff sleeves.', { Fabric: 'Crepe', Sizes: 'S – XL' }, 'Casual, college'],
      ['Leather Belt', 'Accessories', '', '₹ 499', 'Genuine leather belt with metal buckle.', { Sizes: 'Free size' }],
      ["Men's Cotton Veshti", 'Ethnic Wear', '', '₹ 599', 'Pure cotton dhoti with gold border.', { Fabric: 'Cotton' }, 'Festive, temple', true],
    ],
  },
  {
    slug: 'demo-hydraulics', type: 'hydraulics', company: 'Precision Hydraulics & Engineering', phone: '+91 94440 55667',
    profile: { address: 'B-24, Industrial Estate, Guindy, Chennai 600032', yearsInBusiness: 20, clientsServed: 600, statValue: '5,000+',
      gstNo: '33AAAPH1234K1Z2', certifications: 'ISO 9001:2015\nAuthorised dealer – leading brands' },
    items: [
      ['Variable Displacement Piston Pump', 'Hydraulic Pumps', 'New', '', 'Axial piston pump for industrial and mobile applications.', { Brand: 'Rexroth', Model: 'A10VSO 45', 'Pressure rating': '280 bar', 'Flow rate': '45 cc/rev', Warranty: '12 months' }, 'Machine tools, presses, plastic machinery', true],
      ['Vane Pump', 'Hydraulic Pumps', 'New', '₹ 18,500', 'Quiet, efficient fixed vane pump.', { Brand: 'Yuken', Model: 'PV2R1-19', 'Pressure rating': '160 bar' }, 'Injection moulding, machine tools', true],
      ['Double Acting Hydraulic Cylinder', 'Hydraulic Cylinders', 'New', 'From ₹ 9,000', 'Custom-built cylinders in any bore and stroke.', { 'Mounting / Size': 'Bore 40–250 mm', 'Pressure rating': '210 bar' }, 'Presses, construction equipment', true],
      ['Directional Control Valve', 'Valves', 'New', '', 'Solenoid operated 4/3 way valve, NG6.', { Brand: 'Rexroth', Model: '4WE6', 'Pressure rating': '315 bar' }, 'Industrial automation'],
      ['Hydraulic Power Pack 5 HP', 'Power Packs', 'New', 'From ₹ 65,000', 'Compact power pack with tank, motor, pump and valves.', { 'Flow rate': '12 LPM', 'Pressure rating': '150 bar' }, 'Presses, lifts, fixtures', true],
      ['Reconditioned Piston Pump', 'Hydraulic Pumps', 'Reconditioned', '', 'Fully tested reconditioned pumps at a fraction of the new price.', { Warranty: '6 months' }, 'Cost-saving replacements', true],
      ['Hydraulic Hose Assembly', 'Hoses & Fittings', 'New', '', 'Crimped 1SN/2SN hose assemblies made while you wait.', { 'Mounting / Size': '1/4" to 2"' }, 'All hydraulic systems'],
      ['Pump Repair & Testing Service', 'Seals & Spares', 'Reconditioned', '', 'Repair and test-bench certification for pumps and motors.', { Warranty: '3 months' }],
    ],
    clients: [['Sundaram Press Works', 'Chennai'], ['Kaveri Machine Tools', 'Coimbatore'], ['Velan Earthmovers', 'Hosur']],
  },
  {
    slug: 'demo-homemade', type: 'homemade', company: "Amma's Kitchen Delights", phone: '+91 98848 77889',
    profile: { address: 'Mylapore, Chennai (home kitchen, delivery only)', yearsInBusiness: 4, clientsServed: 2500, statValue: '10,000+',
      openingHours: 'Orders: 8 am – 8 pm, all days' },
    items: [
      ['Mango Thokku Pickle', 'Pickles', '', '₹ 180 / 250 g', 'Tangy grated raw mango pickle made in gingelly oil.', { 'Weight / Size': '250 g', Ingredients: 'Raw mango, chilli, gingelly oil, fenugreek', 'Shelf life': '6 months' }, 'No preservatives, traditional recipe', true],
      ['Garlic Pickle', 'Pickles', '', '₹ 200 / 250 g', 'Spicy whole-garlic pickle, slow cooked.', { 'Weight / Size': '250 g', 'Shelf life': '6 months' }, 'No preservatives', true],
      ['Murukku (Rice Chakli)', 'Snacks', '', '₹ 150 / 250 g', 'Crispy hand-pressed murukku made fresh.', { 'Weight / Size': '250 g', 'Shelf life': '30 days' }, 'Fresh batch, crunchy', true],
      ['Coconut Burfi', 'Sweets', '', '₹ 220 / 250 g', 'Soft coconut burfi with cardamom.', { 'Weight / Size': '250 g', 'Shelf life': '7 days' }, 'Festival favourite', true],
      ['Sambar Powder', 'Masala & Powders', '', '₹ 120 / 200 g', 'Freshly roasted and ground sambar powder.', { 'Weight / Size': '200 g', 'Shelf life': '4 months' }],
      ['Sathu Maavu Health Mix', 'Health Mixes', '', '₹ 260 / 500 g', 'Multigrain health mix with nuts, ideal for kids and elders.', { 'Weight / Size': '500 g', Ingredients: 'Ragi, millets, almonds, cashew' }, 'High protein, no sugar', true],
      ['Diwali Gift Hamper', 'Gift Hampers', '', '₹ 1,499', 'Assorted sweets and snacks in a festive box.', { 'Weight / Size': '1.5 kg' }, 'Corporate gifting available'],
    ],
  },
]
