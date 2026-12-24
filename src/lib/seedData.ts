import type {
  AdBanner,
  Category,
  HeroSlide,
  Product,
  Review,
  SiteSettings,
} from '../types';

// Local generated assets (bundled reliably with Vite / Netlify)
export const IMG_HERO_HARVEST = '/src/assets/images/hero_fresh_harvest_1798019427732.jpg';
export const IMG_HERO_STYLE = '/src/assets/images/hero_artisan_style_1798019427350.jpg';
export const IMG_VEGGIES = '/src/assets/images/prod_fresh_veggies_1798019428868.jpg';
export const IMG_WATCH = '/src/assets/images/prod_leather_watch_1798019428764.jpg';
export const IMG_HONEY = '/src/assets/images/prod_raw_honey_1798019428004.jpg';
export const IMG_HEADPHONES = '/src/assets/images/prod_studio_headphones_1798019429904.jpg';

// User-provided PhonePe UPI QR Scanner image
export const DEFAULT_UPI_QR_IMAGE = '/assets/aistudio/Screenshot_20261223-142423_2_db2d0c2f.jpg';
export const DEFAULT_UPI_ID = '9550075665@ybl';

function makeArtSvg(
  bg1: string,
  bg2: string,
  accent: string,
  symbolPath: string,
  label: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#bg)"/>
    <circle cx="200" cy="180" r="105" fill="${accent}" fill-opacity="0.14"/>
    <g transform="translate(130, 110)" fill="none" stroke="${accent}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">
      ${symbolPath}
    </g>
    <text x="200" y="336" text-anchor="middle" font-family="Georgia, serif" font-size="24" font-weight="700" fill="${accent}">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const SVG_STATIONERY = makeArtSvg(
  '#FAF4EA',
  '#EFE4D2',
  '#0F4C5C',
  '<rect x="26" y="16" width="88" height="114" rx="8"/><line x1="48" y1="46" x2="94" y2="46"/><line x1="48" y1="70" x2="94" y2="70"/><line x1="48" y1="94" x2="78" y2="94"/>',
  'Fine Stationery'
);

export const SVG_CLOTHING = makeArtSvg(
  '#F9F1EA',
  '#F1DDD0',
  '#D95D39',
  '<path d="M40 20 L70 40 L100 20 L132 48 L112 76 L98 62 L98 130 L42 130 L42 62 L28 76 L8 48 Z"/>',
  'Handloom Wear'
);

export const SVG_TOTE = makeArtSvg(
  '#F7F4EE',
  '#EAE3D6',
  '#4F772D',
  '<path d="M24 52 H116 L108 130 H32 Z"/><path d="M48 52 V34 A22 22 0 0 1 92 34 V52"/>',
  'Canvas Tote'
);

export const SVG_BRUSH = makeArtSvg(
  '#FAF6EC',
  '#EFE7D4',
  '#5F0F40',
  '<path d="M108 18 L124 34 L56 102 L34 108 L40 86 Z"/><path d="M34 108 C18 112 16 128 28 128 C44 128 48 114 56 102"/>',
  'Art Supplies'
);

export const SVG_RICE = makeArtSvg(
  '#F9F5EB',
  '#EDE4CE',
  '#0F4C5C',
  '<path d="M18 76 H122 C122 112 98 128 70 128 C42 128 18 112 18 76 Z"/><path d="M32 76 C38 48 102 48 108 76"/>',
  'Basmati Grains'
);

export const SVG_SMARTWATCH = makeArtSvg(
  '#F3F5F6',
  '#E3E9EC',
  '#0F4C5C',
  '<rect x="46" y="14" width="48" height="22" rx="6"/><rect x="46" y="104" width="48" height="22" rx="6"/><rect x="34" y="34" width="72" height="72" rx="18"/><path d="M70 54 V70 L82 78"/>',
  'Smart Watch'
);

export const DEFAULT_LOGO_SVG =
  `data:image/svg+xml;utf8,` +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0F4C5C"/>
        <stop offset="55%" stop-color="#D95D39"/>
        <stop offset="100%" stop-color="#F0A202"/>
      </linearGradient>
    </defs>
    <rect width="100" height="100" rx="24" fill="url(#g)"/>
    <path d="M26 68 L48 26 L56 26 L76 68 L66 68 L61 56 L41 56 L36 68 Z M45 47 L57 47 L51 34 Z" fill="#FFFDF9"/>
    <circle cx="72" cy="28" r="6" fill="#F0A202" stroke="#FFFDF9" stroke-width="2"/>
  </svg>`);

export const DEFAULT_UPI_QR_SVG =
  `data:image/svg+xml;utf8,` +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <rect width="200" height="200" rx="16" fill="#FFFFFF" stroke="#0F4C5C" stroke-width="4"/>
    <rect x="20" y="20" width="50" height="50" rx="6" fill="none" stroke="#0F4C5C" stroke-width="8"/>
    <rect x="33" y="33" width="24" height="24" rx="2" fill="#D95D39"/>
    <rect x="130" y="20" width="50" height="50" rx="6" fill="none" stroke="#0F4C5C" stroke-width="8"/>
    <rect x="143" y="33" width="24" height="24" rx="2" fill="#0F4C5C"/>
    <rect x="20" y="130" width="50" height="50" rx="6" fill="none" stroke="#0F4C5C" stroke-width="8"/>
    <rect x="33" y="143" width="24" height="24" rx="2" fill="#0F4C5C"/>
    <rect x="88" y="28" width="12" height="12" fill="#0F4C5C"/>
    <rect x="104" y="44" width="12" height="12" fill="#D95D39"/>
    <rect x="88" y="64" width="12" height="24" fill="#0F4C5C"/>
    <rect x="30" y="88" width="24" height="12" fill="#0F4C5C"/>
    <rect x="64" y="96" width="20" height="20" fill="#F0A202"/>
    <rect x="96" y="96" width="24" height="24" rx="4" fill="#0F4C5C"/>
    <rect x="132" y="88" width="16" height="16" fill="#D95D39"/>
    <rect x="156" y="96" width="20" height="28" fill="#0F4C5C"/>
    <rect x="90" y="136" width="18" height="18" fill="#0F4C5C"/>
    <rect x="118" y="136" width="14" height="40" fill="#D95D39"/>
    <rect x="144" y="144" width="32" height="14" fill="#0F4C5C"/>
    <rect x="144" y="166" width="16" height="14" fill="#F0A202"/>
    <text x="100" y="193" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="#0F4C5C">SCAN &amp; PAY • AWRSHOP</text>
  </svg>`);

export const SEED_SETTINGS: SiteSettings = {
  id: 'site_settings',
  brandName: 'AwrShop',
  tagline: 'Curated everyday essentials painted with quality, warmth, and trust.',
  logo: DEFAULT_LOGO_SVG,
  whatsappNumber: '9059085972',
  dialerNumber: '9059085972',
  deliveryCharge: 30,
  freeDeliveryThreshold: 299,
  pickupEnabled: true,
  pickupStoreName: 'AwrShop Store',
  pickupAddress: 'Enter your store pickup address in Admin → General & UPI',
  pickupHours: '9:00 AM – 8:00 PM (Daily)',
  pickupMapUrl: '',
  upiOwnerName: 'AwrShop Store Owner',
  upiId: DEFAULT_UPI_ID,
  upiQrImage: DEFAULT_UPI_QR_IMAGE,
  footerText: '© 2026 AwrShop. Crafted with care for seamless shopping.',
  adminPasswordHash: '',
  socials: {
    dialer: 'tel:9059085972',
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    youtube: 'https://youtube.com',
  },
  pages: {
    about: {
      title: 'About Us',
      content:
        'Welcome to AwrShop!\n\nWe bring curated everyday essentials—from farm-fresh cut & packed vegetables and leafy greens to groceries, clothing, accessories, stationery, and smart gadgets—straight to your doorstep.\n\nOur promise is quality, warmth, and trustworthy service with seamless ordering.',
    },
    terms: {
      title: 'Terms & Policies',
      content:
        '1. Orders & Payments\nWe accept Cash on Delivery (COD), UPI QR payments, and direct WhatsApp orders.\n\n2. Delivery\nOrders are processed promptly and delivered within our estimated service window.\n\n3. Returns & Refunds\nPlease reach out within 24 hours of delivery for damaged or incorrect items.\n\n4. Privacy\nYour personal information is used strictly to fulfill and support your orders.',
    },
    contact: {
      title: 'Contact Us',
      content:
        'Have a question or need help with an order? Reach out to us directly:\n\nPhone / Dialer: 9059085972\nWhatsApp: +91 9059085972\nBusiness Hours: Monday – Sunday, 9:00 AM – 9:00 PM\n\nYou can also tap the Call or WhatsApp icon in the footer to connect instantly!',
    },
  },
  github: {
    owner: 'AwrShop',
    repo: 'awrshop-website',
    branch: 'main',
    filePath: 'data/awrshop-db.json',
    autoLoadPublic: true,
  },
};

export const SEED_HERO_SLIDES: HeroSlide[] = [
  {
    id: 'hero-1',
    title: 'Fresh Harvest, Delivered Daily',
    subtitle: 'Farm-fresh vegetables and pantry staples handpicked for your kitchen.',
    cta: 'Shop Fresh Veggies',
    categoryId: 'cat-veggies',
    image: IMG_HERO_HARVEST,
    order: 0,
  },
  {
    id: 'hero-2',
    title: 'Artisan Style & Accessories',
    subtitle: 'Handloom cotton apparel, leather watches, and everyday canvas essentials.',
    cta: 'Explore Fashion',
    categoryId: 'cat-clothing',
    image: IMG_HERO_STYLE,
    order: 1,
  },
];

export const SEED_AD_BANNERS: AdBanner[] = [
  {
    id: 'ad-1',
    title: 'Wellness Harvest Bundle',
    subtitle: 'Farm-fresh organic veggies & raw wildflower honey delivered together.',
    image: IMG_HERO_HARVEST,
    order: 0,
  },
  {
    id: 'ad-2',
    title: 'Studio & Everyday Essentials',
    subtitle: 'Handloom shirts, classic watches, and crisp audio picks.',
    image: IMG_HERO_STYLE,
    order: 1,
  },
];

export const SEED_CATEGORIES: Category[] = [
  {
    id: 'cat-veggies',
    name: 'Fresh Veggies',
    image: IMG_VEGGIES,
    subcategories: ['Leafy Greens', 'Root Veggies', 'Organic'],
    order: 0,
  },
  {
    id: 'cat-accessories',
    name: 'Accessories',
    image: IMG_WATCH,
    subcategories: ['Watches', 'Bags', 'Jewelry'],
    order: 1,
  },
  {
    id: 'cat-stationary',
    name: 'Stationery',
    image: SVG_STATIONERY,
    subcategories: ['Notebooks', 'Pens', 'Art Supplies'],
    order: 2,
  },
  {
    id: 'cat-grocery',
    name: 'Grocery',
    image: IMG_HONEY,
    subcategories: ['Spices', 'Grains', 'Oils & Honey'],
    comingSoon: true,
    order: 3,
  },
  {
    id: 'cat-clothing',
    name: 'Clothing',
    image: SVG_CLOTHING,
    subcategories: ['Men', 'Women', 'Ethnic'],
    comingSoon: true,
    order: 4,
  },
  {
    id: 'cat-gadgets',
    name: 'Gadgets',
    image: IMG_HEADPHONES,
    subcategories: ['Audio', 'Wearables', 'Chargers'],
    comingSoon: true,
    order: 5,
  },
];

export const SEED_PRODUCTS: Product[] = [
  {
    id: 'p-1',
    title: 'Organic Baby Spinach & Harvest Box',
    categoryId: 'cat-veggies',
    subcategory: 'Leafy Greens',
    quantity: '500 g',
    price: 120,
    originalPrice: 160,
    inStock: true,
    description: 'Crisp pesticide-free baby spinach paired with vine tomatoes and sweet carrots.',
    image: IMG_VEGGIES,
    images: [IMG_VEGGIES, IMG_HERO_HARVEST],
  },
  {
    id: 'p-2',
    title: 'Farm Red Tomatoes',
    categoryId: 'cat-veggies',
    subcategory: 'Organic',
    quantity: '1 kg',
    price: 55,
    originalPrice: 75,
    inStock: true,
    description: 'Juicy vine-ripened red tomatoes straight from local artisan farms.',
    image: IMG_HERO_HARVEST,
  },
  {
    id: 'p-3',
    title: 'Classic Leather Watch',
    categoryId: 'cat-accessories',
    subcategory: 'Watches',
    quantity: '1 piece',
    price: 1499,
    originalPrice: 2199,
    inStock: true,
    description: 'Minimalist analog timepiece with genuine warm cognac brown leather strap.',
    image: IMG_WATCH,
    images: [IMG_WATCH, IMG_HERO_STYLE],
  },
  {
    id: 'p-4',
    title: 'Artisan Canvas Tote Bag',
    categoryId: 'cat-accessories',
    subcategory: 'Bags',
    quantity: '1 piece',
    price: 699,
    originalPrice: 999,
    inStock: true,
    description: 'Spacious heavy-duty cotton canvas tote crafted for everyday market carry.',
    image: SVG_TOTE,
  },
  {
    id: 'p-5',
    title: 'Linen Hardcover Journal',
    categoryId: 'cat-stationary',
    subcategory: 'Notebooks',
    quantity: '192 pages',
    price: 349,
    originalPrice: 499,
    inStock: true,
    description: 'Thick 120gsm ivory paper bound in natural linen with ribbon bookmark.',
    image: SVG_STATIONERY,
  },
  {
    id: 'p-6',
    title: 'Watercolor Brush Pen Set',
    categoryId: 'cat-stationary',
    subcategory: 'Art Supplies',
    quantity: '24 colors',
    price: 549,
    originalPrice: 799,
    inStock: true,
    description: 'Rich vibrant pigments suited for painterly journaling and illustrations.',
    image: SVG_BRUSH,
  },
  {
    id: 'p-7',
    title: 'Wildflower Raw Honey',
    categoryId: 'cat-grocery',
    subcategory: 'Oils & Honey',
    quantity: '500 g',
    price: 420,
    originalPrice: 520,
    inStock: true,
    description: 'Unfiltered, pure golden honey sourced directly from forest apiaries.',
    image: IMG_HONEY,
  },
  {
    id: 'p-8',
    title: 'Premium Basmati Rice',
    categoryId: 'cat-grocery',
    subcategory: 'Grains',
    quantity: '5 kg',
    price: 680,
    originalPrice: 820,
    inStock: true,
    description: 'Extra-long aged aromatic grains for fluffy biryanis and festive pulao.',
    image: SVG_RICE,
  },
  {
    id: 'p-9',
    title: 'Handloom Cotton Kurta',
    categoryId: 'cat-clothing',
    subcategory: 'Ethnic',
    quantity: 'Sizes S–XL',
    price: 1199,
    originalPrice: 1699,
    inStock: true,
    description: 'Breathable woven cotton in rich earthy terracotta tones.',
    image: IMG_HERO_STYLE,
    images: [IMG_HERO_STYLE, SVG_CLOTHING],
  },
  {
    id: 'p-10',
    title: 'Relaxed Linen Shirt',
    categoryId: 'cat-clothing',
    subcategory: 'Men',
    quantity: 'Sizes M–XL',
    price: 1350,
    originalPrice: 1899,
    inStock: true,
    description: 'Tailored everyday comfort for warm afternoons and evening outings.',
    image: SVG_CLOTHING,
  },
  {
    id: 'p-11',
    title: 'Studio Wireless Headphones',
    categoryId: 'cat-gadgets',
    subcategory: 'Audio',
    quantity: '40h battery',
    price: 2499,
    originalPrice: 3499,
    inStock: true,
    description: 'Deep warm bass, brushed brass detailing, and plush all-day ear cushions.',
    image: IMG_HEADPHONES,
  },
  {
    id: 'p-12',
    title: 'Minimalist Smart Watch',
    categoryId: 'cat-gadgets',
    subcategory: 'Wearables',
    quantity: '10-day battery',
    price: 2999,
    originalPrice: 4499,
    inStock: true,
    description: 'Crisp display, heart-rate tracking, and weather-sealed matte aluminum case.',
    image: SVG_SMARTWATCH,
  },
];

export const SEED_REVIEWS: Review[] = [
  {
    id: 'r-1',
    name: 'Ananya Reddy',
    rating: 5,
    date: '2026-12-20',
    status: 'approved',
    reply: 'Thank you Ananya! Glad you loved the harvest.',
    comment: 'Absolutely love the packaging and super fresh veggies! Delivered right on time in Hyderabad.',
  },
  {
    id: 'r-2',
    name: 'Rohan Sharma',
    rating: 5,
    date: '2026-12-18',
    status: 'approved',
    reply: '',
    comment: 'The leather watch and wireless headphones feel super premium. WhatsApp order confirmation was instant!',
  },
  {
    id: 'r-3',
    name: 'Meera Nair',
    rating: 5,
    date: '2026-12-15',
    status: 'approved',
    reply: 'We appreciate your support!',
    comment: 'Such a soothing, beautiful website to shop on. Found all my art supplies in seconds.',
  },
  {
    id: 'r-4',
    name: 'Karthik Rao',
    rating: 4,
    date: '2026-12-12',
    status: 'approved',
    reply: '',
    comment: 'Wildflower honey is genuinely pure. Will definitely reorder groceries next week.',
  },
];
