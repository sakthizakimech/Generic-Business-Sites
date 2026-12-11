/**
 * Business types: the starting point for each customer website.
 * A type decides the default text, categories, colours, the detail fields on each item,
 * and words such as "Products" vs "Services" or "Get a Quote" vs "Book Appointment".
 * Everything except the labels can be changed later by the customer in their admin.
 *
 * To add a new type, copy one block below and change it. No other code changes are needed.
 */
const T = {}

T.general = {
  theme: 'modern', fontHeading: 'Poppins', fontBody: 'Inter',
  name: 'General business', icon: 'building', color: '#0b5cad',
  description: 'Any shop or service business',
  item: 'Product', items: 'Products', b2b: false, cta: 'Enquire Now',
  tagline: 'Quality products and friendly service',
  heroTitle: 'Welcome to {company}',
  heroSubtitle: 'Explore our range and get in touch. We are happy to help you choose the right option.',
  about: '{company} is a trusted local business serving customers with quality products and dependable service.',
  categories: ['Featured', 'New Arrivals', 'Best Sellers', 'Offers'],
  variants: null,
  specFields: [{ label: 'Brand' }, { label: 'Size' }, { label: 'Colour' }, { label: 'Warranty' }],
  specsTitle: 'Details', tagsLabel: 'Good for',
  pricePlaceholder: 'e.g. ₹ 499', priceEmpty: 'Ask for price',
  searchPlaceholder: 'Search products',
  enquiry: { title: 'Enquire about this', text: 'Send us a message and we will reply soon.', qtyLabel: 'Quantity', qtyPlaceholder: 'e.g. 2',
    message: 'Hello, I am interested in {name}. Please share the details.', done: 'We will contact you shortly.' },
  highlightsTitle: 'Why customers love us', highlightIcon: 'star',
  highlights: ['Quality assured', 'Fair prices', 'Quick response', 'Friendly service'],
  reasonsTitle: 'Service you can count on',
  reasons: [
    { icon: 'shield', title: 'Trusted quality', text: 'We only offer products we are proud of.' },
    { icon: 'tag', title: 'Fair prices', text: 'Honest pricing with no hidden charges.' },
    { icon: 'truck', title: 'Quick delivery', text: 'Fast dispatch or pick-up at your convenience.' },
    { icon: 'heart', title: 'Customer first', text: 'We are always happy to help before and after you buy.' },
  ],
  statLabel: 'Products available', clientsLabel: 'Happy customers', clientsTitle: 'Our customers',
  ctaTitle: 'Have a question?', ctaText: 'Call, WhatsApp or send us a message. We usually reply within a few hours.',
  contactIntro: 'Send us your question or requirement. We usually reply the same day.',
}

T.plastics = {
  theme: 'classic', fontHeading: 'Inter', fontBody: 'Inter',
  name: 'Plastic raw materials', icon: 'beaker', color: '#0b5cad',
  description: 'Virgin and recycled polymer traders',
  item: 'Product', items: 'Products', b2b: true, cta: 'Get a Quote',
  tagline: 'Virgin & Recycled Plastic Raw Materials',
  heroTitle: 'Trusted Supplier of Virgin & Recycled Polymers',
  heroSubtitle: 'Consistent quality PP, HDPE, LDPE, LLDPE, PVC, PET and engineering plastics, delivered on time for manufacturers across industries.',
  about: '{company} is a trader and supplier of plastic raw materials. We supply prime virgin polymers from leading producers and quality-tested recycled granules, helping manufacturers reduce cost and environmental impact.',
  categories: ['PP (Polypropylene)', 'HDPE', 'LDPE', 'LLDPE', 'PVC', 'PET', 'ABS', 'PS / HIPS', 'Nylon (PA)', 'Engineering Plastics'],
  variants: { label: 'Material type', options: [
    { value: 'Virgin', title: 'Virgin Polymers', icon: 'beaker', text: 'Prime grades from leading petrochemical producers for demanding applications.' },
    { value: 'Recycled', title: 'Recycled Polymers', icon: 'recycle', text: 'Cleaned, re-processed granules, regrind and flakes. Cost effective and sustainable.' },
  ] },
  specFields: [
    { label: 'Form', placeholder: 'Granules / Regrind / Flakes / Powder' }, { label: 'Grade', placeholder: 'e.g. H110MA' },
    { label: 'Melt Flow Index (MFI)', placeholder: 'e.g. 11 g/10 min' }, { label: 'Density', placeholder: 'e.g. 0.905 g/cm³' },
    { label: 'Colour', placeholder: 'Natural / Black / Milky' }, { label: 'Packaging', placeholder: '25 kg bags' },
    { label: 'Minimum order', placeholder: 'e.g. 1 MT' },
  ],
  specsTitle: 'Technical specifications', tagsLabel: 'Applications',
  pricePlaceholder: 'e.g. ₹ 98/kg', priceEmpty: 'Price on request',
  searchPlaceholder: 'Search by name, grade or application',
  enquiry: { title: 'Request a quote', text: 'Get price, availability and the test certificate for this grade.', qtyLabel: 'Required quantity', qtyPlaceholder: 'e.g. 5 MT per month',
    message: 'I am interested in {name}. Please share price and availability.', done: 'Our team will contact you shortly with price and availability.' },
  highlightsTitle: 'Industries we serve', highlightIcon: 'factory',
  highlights: ['Packaging', 'Automotive', 'Pipes & Fittings', 'Household Products', 'Agriculture', 'Textiles & Fibre', 'Electrical', 'Construction'],
  reasonsTitle: 'A supply partner you can rely on',
  reasons: [
    { icon: 'shield', title: 'Quality assured', text: 'Every lot is tested for MFI, moisture and contamination. COA available on request.' },
    { icon: 'tag', title: 'Competitive pricing', text: 'Direct sourcing from producers and recyclers keeps our prices sharp.' },
    { icon: 'truck', title: 'On-time delivery', text: 'Reliable dispatch and logistics so your production never stops.' },
    { icon: 'recycle', title: 'Sustainable options', text: 'Quality recycled grades that cut cost and your carbon footprint.' },
  ],
  statLabel: 'Supplied every month', clientsLabel: 'Happy clients', clientsTitle: 'Trusted by manufacturers',
  ctaTitle: 'Need a price for your monthly requirement?', ctaText: "Share the grade and quantity, and we'll get back with our best price.",
  contactIntro: 'Tell us the grade, quantity and delivery location. We usually reply within one working day.',
}

T.clothing = {
  theme: 'modern', fontHeading: 'Montserrat', fontBody: 'Lato',
  name: 'Clothing store', icon: 'shirt', color: '#1e293b',
  description: 'Readymade garments for men, women and kids',
  item: 'Product', items: 'Collection', b2b: false, cta: 'Shop on WhatsApp',
  tagline: 'Fashion for the whole family',
  heroTitle: 'New Season, New Styles',
  heroSubtitle: 'Trendy and comfortable clothing for men, women and kids at prices you will love. Visit our store or order on WhatsApp.',
  about: '{company} is a family clothing store offering the latest styles in everyday wear, festive wear and kids wear, all handpicked for quality and comfort.',
  categories: ['Men', 'Women', 'Kids', 'Ethnic Wear', 'Western Wear', 'Accessories'],
  variants: null,
  specFields: [{ label: 'Fabric', placeholder: 'e.g. Cotton' }, { label: 'Sizes', placeholder: 'S, M, L, XL' }, { label: 'Colours', placeholder: 'e.g. Navy, Maroon' },
    { label: 'Fit', placeholder: 'Regular / Slim' }, { label: 'Wash care', placeholder: 'Machine wash' }],
  specsTitle: 'Product details', tagsLabel: 'Occasion',
  pricePlaceholder: 'e.g. ₹ 899', priceEmpty: 'Ask for price',
  searchPlaceholder: 'Search shirts, kurtis, jeans…',
  enquiry: { title: 'Order this item', text: 'Tell us your size and colour. We will confirm availability.', qtyLabel: 'Size & quantity', qtyPlaceholder: 'e.g. M × 2',
    message: 'Hi, I would like to order {name}. Is it available?', done: 'We will confirm availability and contact you shortly.' },
  highlightsTitle: 'Shop by occasion', highlightIcon: 'star',
  highlights: ['Daily wear', 'Office wear', 'Party wear', 'Festive', 'Wedding', 'Kids'],
  reasonsTitle: 'Why shop with us',
  reasons: [
    { icon: 'star', title: 'Latest trends', text: 'Fresh arrivals every week across all categories.' },
    { icon: 'tag', title: 'Best prices', text: 'Great quality at prices that suit every budget.' },
    { icon: 'refresh', title: 'Easy exchange', text: 'Hassle-free size exchange on unused items.' },
    { icon: 'truck', title: 'Home delivery', text: 'Order on WhatsApp and get it delivered to your door.' },
  ],
  statLabel: 'Styles in store', clientsLabel: 'Happy customers', clientsTitle: 'Loved by our customers',
  ctaTitle: 'Saw something you like?', ctaText: 'Send us a message on WhatsApp with the item name. We will help with size and delivery.',
  contactIntro: 'Visit our store or send us a message. We are happy to help with sizes and availability.',
}

T.boutique = {
  theme: 'elegant', fontHeading: 'Cormorant Garamond', fontBody: 'Lato',
  name: 'Boutique & tailoring', icon: 'scissors', color: '#9d174d',
  description: 'Designer wear, bridal and custom stitching',
  item: 'Design', items: 'Collection', b2b: false, cta: 'Book Appointment',
  tagline: 'Designer wear & custom stitching',
  heroTitle: 'Designs Made Just for You',
  heroSubtitle: 'Bridal wear, party wear and perfectly fitted blouses and dresses, stitched with care by our expert designers.',
  about: '{company} is a boutique creating elegant designer outfits and custom-stitched clothing. From bridal lehengas to everyday kurtis, every piece is made to fit you perfectly.',
  categories: ['Bridal Wear', 'Blouses', 'Lehengas', 'Salwar & Kurtis', 'Gowns', 'Kids Wear', 'Alterations'],
  variants: { label: 'Type', options: [
    { value: 'Ready to wear', title: 'Ready to Wear', icon: 'shirt', text: 'Handpicked designer pieces available in store.' },
    { value: 'Custom stitching', title: 'Custom Stitching', icon: 'scissors', text: 'Made to your measurements and choice of design.' },
  ] },
  specFields: [{ label: 'Fabric', placeholder: 'e.g. Silk, Georgette' }, { label: 'Work', placeholder: 'e.g. Aari, Zardosi, Embroidery' },
    { label: 'Delivery time', placeholder: 'e.g. 7–10 days' }, { label: 'Sizes', placeholder: 'Custom fit' }],
  specsTitle: 'Design details', tagsLabel: 'Perfect for',
  pricePlaceholder: 'e.g. From ₹ 2,500', priceEmpty: 'Price on request',
  searchPlaceholder: 'Search blouses, lehengas, gowns…',
  enquiry: { title: 'Book a fitting', text: 'Share your preferred date and we will confirm your appointment.', qtyLabel: 'Preferred date & time', qtyPlaceholder: 'e.g. Saturday 11 am',
    message: 'Hi, I am interested in {name}. I would like to book an appointment.', done: 'We will call you to confirm your appointment.' },
  highlightsTitle: 'Occasions we design for', highlightIcon: 'heart',
  highlights: ['Weddings', 'Engagement', 'Reception', 'Festivals', 'Parties', 'Baby shower'],
  reasonsTitle: 'Crafted with love',
  reasons: [
    { icon: 'scissors', title: 'Perfect fit', text: 'Every outfit is stitched to your exact measurements.' },
    { icon: 'sparkles', title: 'Unique designs', text: 'Our designers create looks you will not find anywhere else.' },
    { icon: 'clock', title: 'On-time delivery', text: 'Your outfit is ready well before your big day.' },
    { icon: 'heart', title: 'Personal attention', text: 'One-to-one consultation from design to final fitting.' },
  ],
  statLabel: 'Outfits stitched', clientsLabel: 'Happy brides & clients', clientsTitle: 'Our happy clients',
  ctaTitle: 'Planning an outfit for a special day?', ctaText: 'Book a consultation with our designer. Bring your ideas, we will make them real.',
  contactIntro: 'Book an appointment or drop in at our boutique. We recommend calling ahead for bridal consultations.',
}

T.beauty = {
  theme: 'elegant', fontHeading: 'Playfair Display', fontBody: 'Poppins',
  name: 'Beauty parlour & salon', icon: 'sparkles', color: '#be185d',
  description: 'Beauty, hair, skin and bridal services',
  item: 'Service', items: 'Services', b2b: false, cta: 'Book Appointment',
  tagline: 'Beauty, hair & bridal studio',
  heroTitle: 'Look Good, Feel Beautiful',
  heroSubtitle: 'Hair, skin, makeup and bridal services by trained beauticians using quality products in a clean, relaxing space.',
  about: '{company} is a beauty parlour offering hair, skin, makeup and bridal services. Our trained team uses quality products and strict hygiene so you can relax and enjoy your visit.',
  categories: ['Hair', 'Skin & Facial', 'Makeup', 'Bridal', 'Waxing & Threading', 'Nails', 'Spa & Massage'],
  variants: null,
  specFields: [{ label: 'Duration', placeholder: 'e.g. 45 minutes' }, { label: 'Suitable for', placeholder: 'All skin types' },
    { label: 'Products used', placeholder: 'e.g. Lakmé, O3+' }, { label: 'Home service', placeholder: 'Available / Not available' }],
  specsTitle: 'Service details', tagsLabel: 'Includes',
  pricePlaceholder: 'e.g. From ₹ 499', priceEmpty: 'Call for price',
  searchPlaceholder: 'Search facial, hair spa, bridal…',
  enquiry: { title: 'Book this service', text: 'Choose a convenient time and we will confirm by phone or WhatsApp.', qtyLabel: 'Preferred date & time', qtyPlaceholder: 'e.g. Tomorrow 4 pm',
    message: 'Hi, I would like to book {name}.', done: 'We will confirm your appointment shortly.' },
  highlightsTitle: 'Popular for', highlightIcon: 'sparkles',
  highlights: ['Bridal makeup', 'Party makeup', 'Hair spa', 'Facials', 'Hair colouring', 'Pre-bridal packages'],
  reasonsTitle: 'Why our clients return',
  reasons: [
    { icon: 'sparkles', title: 'Trained experts', text: 'Certified beauticians with years of experience.' },
    { icon: 'shield', title: 'Hygiene first', text: 'Sterilised tools and fresh disposables for every client.' },
    { icon: 'award', title: 'Quality products', text: 'Only trusted, skin-friendly brands.' },
    { icon: 'heart', title: 'Relaxing space', text: 'A calm, comfortable salon designed for you.' },
  ],
  statLabel: 'Services offered', clientsLabel: 'Happy clients', clientsTitle: 'Our happy clients',
  ctaTitle: 'Ready for your makeover?', ctaText: 'Book your appointment in a minute by phone, WhatsApp or the form.',
  contactIntro: 'Book an appointment or ask us anything. Walk-ins welcome when slots are free.',
}

T.hydraulics = {
  theme: 'bold', fontHeading: 'Oswald', fontBody: 'Open Sans',
  name: 'Hydraulic & industrial equipment', icon: 'wrench', color: '#c2410c',
  description: 'Hydraulic, pneumatic and industrial suppliers',
  item: 'Product', items: 'Products', b2b: true, cta: 'Get a Quote',
  tagline: 'Hydraulic equipment, spares & service',
  heroTitle: 'Reliable Hydraulic Solutions for Industry',
  heroSubtitle: 'Pumps, cylinders, valves, power packs, hoses and fittings from trusted brands, with expert support and fast delivery.',
  about: '{company} supplies hydraulic and industrial equipment to manufacturers, contractors and workshops. We stock genuine products from leading brands and offer selection support, repair and service.',
  categories: ['Hydraulic Pumps', 'Hydraulic Cylinders', 'Valves', 'Power Packs', 'Hoses & Fittings', 'Seals & Spares', 'Pneumatics'],
  variants: { label: 'Condition', options: [
    { value: 'New', title: 'New Equipment', icon: 'box', text: 'Genuine new products from leading brands with warranty.' },
    { value: 'Reconditioned', title: 'Service & Reconditioned', icon: 'wrench', text: 'Tested, reconditioned units and repair services that save cost.' },
  ] },
  specFields: [{ label: 'Brand', placeholder: 'e.g. Rexroth, Yuken' }, { label: 'Model', placeholder: 'e.g. A10VSO' },
    { label: 'Pressure rating', placeholder: 'e.g. 280 bar' }, { label: 'Flow rate', placeholder: 'e.g. 45 LPM' },
    { label: 'Mounting / Size', placeholder: 'e.g. SAE flange' }, { label: 'Warranty', placeholder: 'e.g. 12 months' }],
  specsTitle: 'Technical specifications', tagsLabel: 'Applications',
  pricePlaceholder: 'e.g. ₹ 45,000', priceEmpty: 'Price on request',
  searchPlaceholder: 'Search by product, brand or model',
  enquiry: { title: 'Request a quote', text: 'Share the model or application and we will send the best price.', qtyLabel: 'Required quantity', qtyPlaceholder: 'e.g. 2 nos',
    message: 'I need a quote for {name}. Please share price and delivery time.', done: 'Our team will send you a quote shortly.' },
  highlightsTitle: 'Industries we serve', highlightIcon: 'factory',
  highlights: ['Machine tools', 'Construction equipment', 'Steel & foundry', 'Plastic machinery', 'Agriculture', 'Material handling', 'Automotive', 'Marine'],
  reasonsTitle: 'Your hydraulics partner',
  reasons: [
    { icon: 'shield', title: 'Genuine products', text: 'Authorised and original products with warranty.' },
    { icon: 'wrench', title: 'Expert support', text: 'Help with selection, installation and troubleshooting.' },
    { icon: 'truck', title: 'Ready stock', text: 'Large inventory for quick dispatch and minimum downtime.' },
    { icon: 'settings', title: 'Repair & service', text: 'In-house repair and testing of pumps, motors and valves.' },
  ],
  statLabel: 'Products in stock', clientsLabel: 'Industrial clients', clientsTitle: 'Trusted by industry',
  ctaTitle: 'Need a pump, cylinder or spare urgently?', ctaText: 'Send us the model number or a photo of the nameplate. We will reply with price and availability.',
  contactIntro: 'Share the model number, application or a photo of the nameplate. We usually reply within a few hours.',
}

T.homemade = {
  theme: 'modern', fontHeading: 'Lora', fontBody: 'Nunito',
  name: 'Home-made products', icon: 'leaf', color: '#15803d',
  description: 'Home-made food, snacks, pickles, crafts, soaps',
  item: 'Product', items: 'Products', b2b: false, cta: 'Order Now',
  tagline: 'Made at home, with love',
  heroTitle: 'Homemade Goodness, Delivered',
  heroSubtitle: 'Traditional recipes made in small batches with natural ingredients. No preservatives, just pure taste.',
  about: '{company} makes traditional homemade products in small batches using family recipes and the best natural ingredients, packed hygienically and delivered fresh.',
  categories: ['Pickles', 'Snacks', 'Sweets', 'Masala & Powders', 'Health Mixes', 'Gift Hampers'],
  variants: null,
  specFields: [{ label: 'Weight / Size', placeholder: 'e.g. 250 g' }, { label: 'Ingredients', placeholder: 'e.g. Mango, sesame oil, chilli' },
    { label: 'Shelf life', placeholder: 'e.g. 6 months' }, { label: 'Storage', placeholder: 'Keep in a cool, dry place' }],
  specsTitle: 'Product details', tagsLabel: 'Highlights',
  pricePlaceholder: 'e.g. ₹ 180 / 250 g', priceEmpty: 'Ask for price',
  searchPlaceholder: 'Search pickles, snacks, sweets…',
  enquiry: { title: 'Order this', text: 'Tell us the quantity and your area. We will confirm the price with delivery.', qtyLabel: 'Quantity', qtyPlaceholder: 'e.g. 2 × 500 g',
    message: 'Hi, I would like to order {name}.', done: 'Thank you! We will confirm your order shortly.' },
  highlightsTitle: 'What makes us special', highlightIcon: 'leaf',
  highlights: ['No preservatives', 'Natural ingredients', 'Small batches', 'Traditional recipes', 'Hygienic packing', 'Fresh delivery'],
  reasonsTitle: 'Pure, fresh, homemade',
  reasons: [
    { icon: 'leaf', title: 'Natural ingredients', text: 'Only fresh, quality ingredients. No artificial colours.' },
    { icon: 'heart', title: 'Family recipes', text: 'Traditional taste passed down through generations.' },
    { icon: 'shield', title: 'Hygienically made', text: 'Prepared and packed in a clean home kitchen.' },
    { icon: 'truck', title: 'Delivered fresh', text: 'Local delivery and courier across India.' },
  ],
  statLabel: 'Orders delivered', clientsLabel: 'Happy families', clientsTitle: 'Loved by families',
  ctaTitle: 'Craving something homemade?', ctaText: 'Order on WhatsApp or send us a message. Bulk and gift orders welcome.',
  contactIntro: 'Place an order or ask about bulk and festive gift orders. We reply quickly on WhatsApp.',
}

/** Website looks. Colours come from the brand colour; the theme changes layout, corners and banner style. */
export const THEMES = [
  { key: 'classic', name: 'Classic', description: 'Dark banner, clean and professional' },
  { key: 'modern', name: 'Modern', description: 'Light and airy with rounded corners' },
  { key: 'elegant', name: 'Elegant', description: 'Soft cream tones, refined and stylish' },
  { key: 'bold', name: 'Bold', description: 'Solid brand-colour banner, strong headings' },
]

/** Google Fonts offered to customers, with the weights each font really has. */
export const FONTS = [
  { name: 'Inter', kind: 'Sans', weights: '400;500;600;700;800' },
  { name: 'Poppins', kind: 'Sans', weights: '400;500;600;700;800' },
  { name: 'Montserrat', kind: 'Sans', weights: '400;500;600;700;800' },
  { name: 'Lato', kind: 'Sans', weights: '400;700;900' },
  { name: 'Open Sans', kind: 'Sans', weights: '400;500;600;700;800' },
  { name: 'Nunito', kind: 'Rounded', weights: '400;600;700;800' },
  { name: 'DM Sans', kind: 'Sans', weights: '400;500;600;700;800' },
  { name: 'Raleway', kind: 'Sans', weights: '400;500;600;700;800' },
  { name: 'Mukta', kind: 'Sans (Indian languages)', weights: '400;500;600;700;800' },
  { name: 'Oswald', kind: 'Condensed', weights: '400;500;600;700' },
  { name: 'Playfair Display', kind: 'Serif', weights: '400;500;600;700;800' },
  { name: 'Cormorant Garamond', kind: 'Serif', weights: '400;500;600;700' },
  { name: 'Merriweather', kind: 'Serif', weights: '400;700;900' },
  { name: 'Lora', kind: 'Serif', weights: '400;500;600;700' },
]
const FONT_MAP = Object.fromEntries(FONTS.map(f => [f.name, f]))
export const isFont = (name) => !!FONT_MAP[name]
export const isTheme = (key) => THEMES.some(t => t.key === key)

/** The look a site uses: its own choices, or its business type's defaults. */
export function appearance(profile, typeKey) {
  const bt = businessType(typeKey)
  const theme = isTheme(profile?.theme) ? profile.theme : bt.theme
  const fontHeading = isFont(profile?.fontHeading) ? profile.fontHeading : bt.fontHeading
  const fontBody = isFont(profile?.fontBody) ? profile.fontBody : bt.fontBody
  return { theme, fontHeading, fontBody, fontsUrl: fontsUrl([fontHeading, fontBody]) }
}
export function fontsUrl(names) {
  const families = [...new Set(names)].filter(isFont)
    .map(n => `family=${encodeURIComponent(n).replace(/%20/g, '+')}:wght@${FONT_MAP[n].weights}`)
  return families.length ? `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap` : null
}

// Fill in defaults so every type has every field.
for (const [key, t] of Object.entries(T)) {
  t.key = key
  for (const [k, v] of Object.entries(T.general)) if (t[k] === undefined) t[k] = v
}

export const BUSINESS_TYPES = T
export const DEFAULT_TYPE = 'general'
export const businessType = (key) => T[key] || T[DEFAULT_TYPE]
export const fill = (text, vars) => String(text || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')
export const typeList = () => Object.values(T).map(t => ({ key: t.key, name: t.name, description: t.description, icon: t.icon, color: t.color, items: t.items }))
