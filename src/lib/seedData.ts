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

// Generated cut & packed vegetable box photos
export const IMG_CUT_GREEN_BOX = '/src/assets/images/cut_green_veggies_box_1798030324264.jpg';
export const IMG_CUT_ROOT_BOX = '/src/assets/images/cut_root_veggies_box_1798030328227.jpg';
export const IMG_CUT_ONION_TOMATO_BOX = '/src/assets/images/cut_onion_tomato_box_1798030327961.jpg';
export const IMG_CUT_GOURD_BOX = '/src/assets/images/cut_gourd_mix_box_1798030328427.jpg';
export const IMG_LEAFY_PALAK_BOX = '/src/assets/images/fresh_leafy_palak_box_1798030328174.jpg';
export const IMG_LEAFY_HERBS_BOX = '/src/assets/images/fresh_herbs_coriander_box_1798030329423.jpg';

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
    title: 'Fresh Cut & Packed, Ready to Cook',
    subtitle: 'Daily vegetables and cleaned leafy greens hygienically chopped and packed in boxes.',
    cta: 'Shop Daily Veggies',
    categoryId: 'cat-daily-veggies',
    image: IMG_CUT_GREEN_BOX,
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
    title: 'Fresh Leafy & Herb Boxes',
    subtitle: 'Cleaned palak, methi, coriander, mint, gongura & curry leaves packed fresh daily.',
    image: IMG_LEAFY_PALAK_BOX,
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

export const FRESH_VEGGIE_CATEGORIES: Category[] = [
  {
    id: 'cat-daily-veggies',
    name: 'Daily Vegetables',
    image: IMG_CUT_GREEN_BOX,
    subcategories: ['Cut & Packed Boxes', 'Root & Tubers', 'Gourds & Beans', 'Kitchen Basics'],
    order: 0,
  },
  {
    id: 'cat-leafy-veggies',
    name: 'Leafy Vegetables',
    image: IMG_LEAFY_PALAK_BOX,
    subcategories: ['Cleaned Greens', 'Fresh Herbs & Bunches'],
    order: 1,
  },
];

export const SEED_CATEGORIES: Category[] = [
  ...FRESH_VEGGIE_CATEGORIES,
  {
    id: 'cat-veggies',
    name: 'Fresh Veggies',
    image: IMG_VEGGIES,
    subcategories: ['Leafy Greens', 'Root Veggies', 'Organic'],
    order: 2,
  },
  {
    id: 'cat-accessories',
    name: 'Accessories',
    image: IMG_WATCH,
    subcategories: ['Watches', 'Bags', 'Jewelry'],
    order: 3,
  },
  {
    id: 'cat-stationary',
    name: 'Stationery',
    image: SVG_STATIONERY,
    subcategories: ['Notebooks', 'Pens', 'Art Supplies'],
    order: 4,
  },
  {
    id: 'cat-grocery',
    name: 'Grocery',
    image: IMG_HONEY,
    subcategories: ['Spices', 'Grains', 'Oils & Honey'],
    order: 5,
  },
  {
    id: 'cat-clothing',
    name: 'Clothing',
    image: SVG_CLOTHING,
    subcategories: ['Men', 'Women', 'Ethnic'],
    order: 6,
  },
  {
    id: 'cat-gadgets',
    name: 'Gadgets',
    image: IMG_HEADPHONES,
    subcategories: ['Audio', 'Wearables', 'Chargers'],
    order: 7,
  },
];

function makeDailyVeg(
  code: string,
  name: string,
  subcategory: string,
  p250: number,
  p500: number,
  p1kg: number,
  image: string,
  note: string
): Product {
  const mrp = Math.round(p250 * 1.2);
  return {
    id: `veg-${code.toLowerCase()}`,
    title: `${code} • ${name} (Cut & Packed Box)`,
    categoryId: 'cat-daily-veggies',
    subcategory,
    quantity: '250g / 500g / 1kg',
    price: p250,
    originalPrice: mrp,
    inStock: true,
    description: `${note}\nToday's price: 250g ₹${p250} • 500g ₹${p500} • 1kg ₹${p1kg}`,
    image,
    images: [image, IMG_VEGGIES],
  };
}

function makeLeafyVeg(
  code: string,
  name: string,
  subcategory: string,
  pBunch: number,
  p250: number,
  p500: number,
  image: string,
  note: string
): Product {
  const mrp = Math.round(pBunch * 1.25);
  return {
    id: `leaf-${code.toLowerCase()}`,
    title: `${code} • ${name} (Fresh Packed)`,
    categoryId: 'cat-leafy-veggies',
    subcategory,
    quantity: 'Bunch / 250g / 500g',
    price: pBunch,
    originalPrice: mrp,
    inStock: true,
    description: `${note}\nToday's price: Bunch ₹${pBunch} • 250g ₹${p250} • 500g ₹${p500}`,
    image,
    images: [image, IMG_VEGGIES],
  };
}

export const FRESH_VEGGIE_PRODUCTS: Product[] = [
  // Daily Vegetables (V01–V31, V24 omitted as per price sheet)
  makeDailyVeg('V01', 'Ladies Finger', 'Cut & Packed Boxes', 28, 52, 98, IMG_CUT_GREEN_BOX, 'Fresh tender bhindi trimmed and sliced into crisp fry-ready pieces in a sealed box.'),
  makeDailyVeg('V02', 'Dondakaya', 'Cut & Packed Boxes', 25, 46, 88, IMG_CUT_GREEN_BOX, 'Young ivy gourd washed and sliced neatly for curries and stir-fry.'),
  makeDailyVeg('V03', 'Kakarakaya', 'Gourds & Beans', 30, 56, 105, IMG_CUT_GREEN_BOX, 'Fresh bitter gourd cleaned and sliced evenly in a hygienic box.'),
  makeDailyVeg('V04', 'Sorakaya', 'Gourds & Beans', 24, 44, 82, IMG_CUT_GOURD_BOX, 'Peeled and cubed tender bottle gourd ready for sambar, dal, or curry.'),
  makeDailyVeg('V05', 'Beerakaya', 'Gourds & Beans', 28, 52, 98, IMG_CUT_GREEN_BOX, 'Peeled and diced ridge gourd packed fresh for quick daily cooking.'),
  makeDailyVeg('V06', 'Carrot', 'Root & Tubers', 26, 48, 92, IMG_CUT_ROOT_BOX, 'Sweet crunchy orange carrots peeled and diced neatly in a clear box.'),
  makeDailyVeg('V07', 'Beans', 'Gourds & Beans', 34, 64, 120, IMG_CUT_GREEN_BOX, 'French beans stringed, trimmed, and cut into even cooking lengths.'),
  makeDailyVeg('V08', 'Onion', 'Kitchen Basics', 22, 40, 75, IMG_CUT_ONION_TOMATO_BOX, 'Tear-free finely diced red onions packed fresh in an airtight prep box.'),
  makeDailyVeg('V09', 'Tomato', 'Kitchen Basics', 20, 36, 68, IMG_CUT_ONION_TOMATO_BOX, 'Ripe farm red tomatoes washed and chopped cleanly for gravies & rasam.'),
  makeDailyVeg('V10', 'Potato', 'Root & Tubers', 18, 34, 64, IMG_CUT_ROOT_BOX, 'Fresh peeled and cubed potatoes ready for curry, fry, or dum.'),
  makeDailyVeg('V11', 'Beetroot', 'Root & Tubers', 24, 44, 84, IMG_CUT_ROOT_BOX, 'Peeled and finely diced vibrant red beetroot packed hygienically.'),
  makeDailyVeg('V12', 'Chikudikaya', 'Gourds & Beans', 32, 60, 114, IMG_CUT_GREEN_BOX, 'Fresh broad beans cleaned and cut into bite-size pieces.'),
  makeDailyVeg('V13', 'Goruchikudukaya', 'Gourds & Beans', 32, 60, 114, IMG_CUT_GREEN_BOX, 'Cluster beans trimmed, washed, and chopped ready to cook.'),
  makeDailyVeg('V14', 'Vankaya', 'Cut & Packed Boxes', 24, 44, 84, IMG_CUT_GOURD_BOX, 'Fresh purple brinjal cut cleanly and packed for quick cooking.'),
  makeDailyVeg('V15', 'Pumpkin', 'Gourds & Beans', 22, 40, 76, IMG_CUT_GOURD_BOX, 'Golden sweet pumpkin deseeded, peeled, and cubed in a clear box.'),
  makeDailyVeg('V16', 'Potlakaya', 'Gourds & Beans', 26, 48, 90, IMG_CUT_GOURD_BOX, 'Fresh snake gourd cleaned, deseeded, and sliced neatly.'),
  makeDailyVeg('V17', 'Peas', 'Cut & Packed Boxes', 45, 85, 160, IMG_CUT_GREEN_BOX, 'Fresh sweet shelled green peas packed ready for pulao and curries.'),
  makeDailyVeg('V18', 'Cabbage', 'Cut & Packed Boxes', 20, 36, 68, IMG_CUT_GOURD_BOX, 'Crisp green cabbage thinly shredded and packed hygienically.'),
  makeDailyVeg('V19', 'Cucumber', 'Cut & Packed Boxes', 20, 36, 68, IMG_CUT_GREEN_BOX, 'Fresh cool cucumber peeled and sliced for salads or raita.'),
  makeDailyVeg('V20', 'Mirchi', 'Kitchen Basics', 28, 52, 98, IMG_CUT_ONION_TOMATO_BOX, 'Green chillies stemmed, washed, and slit or chopped neatly.'),
  makeDailyVeg('V21', 'Corn Seeds', 'Cut & Packed Boxes', 38, 72, 136, IMG_CUT_GOURD_BOX, 'Tender sweet corn kernels freshly stripped and packed in a clear box.'),
  makeDailyVeg('V22', 'Chamadumpalu', 'Root & Tubers', 28, 52, 98, IMG_CUT_ROOT_BOX, 'Fresh arbi (colocasia) cleaned and cut neatly for pulusu or fry.'),
  makeDailyVeg('V23', 'Lemon', 'Kitchen Basics', 35, 65, 125, IMG_CUT_ONION_TOMATO_BOX, 'Juicy yellow lemons washed and packed fresh for everyday use.'),
  makeDailyVeg('V25', 'Aratikaya', 'Cut & Packed Boxes', 24, 44, 82, IMG_CUT_GOURD_BOX, 'Raw green plantain peeled and cubed neatly for curry or bajji.'),
  makeDailyVeg('V26', 'Dosakaya', 'Gourds & Beans', 24, 44, 82, IMG_CUT_GOURD_BOX, 'Yellow cucumber peeled, deseeded, and diced for dal or pachadi.'),
  makeDailyVeg('V27', 'Mullangi', 'Root & Tubers', 22, 40, 76, IMG_CUT_ROOT_BOX, 'White radish peeled and sliced cleanly for sambar or salad.'),
  makeDailyVeg('V28', 'Cauliflower', 'Cut & Packed Boxes', 30, 56, 106, IMG_CUT_GOURD_BOX, 'Crisp cauliflower separated into clean ready-to-cook florets.'),
  makeDailyVeg('V29', 'Drumstick', 'Gourds & Beans', 36, 68, 128, IMG_CUT_GREEN_BOX, 'Tender drumsticks scraped and cut into even sambar lengths.'),
  makeDailyVeg('V30', 'Garlic', 'Kitchen Basics', 68, 130, 250, IMG_CUT_ONION_TOMATO_BOX, 'Fresh hand-peeled garlic cloves ready straight from box to pan.'),
  makeDailyVeg('V31', 'Ginger', 'Kitchen Basics', 55, 105, 200, IMG_CUT_ROOT_BOX, 'Washed, peeled, and sliced fresh ginger root in a sealed box.'),

  // Leafy Vegetables (L01–L12)
  makeLeafyVeg('L01', 'Palak', 'Cleaned Greens', 20, 32, 58, IMG_LEAFY_PALAK_BOX, 'Tender baby spinach leaves cleaned, trimmed, and packed in a crisp box.'),
  makeLeafyVeg('L02', 'Menthi', 'Cleaned Greens', 20, 34, 62, IMG_LEAFY_PALAK_BOX, 'Fresh fenugreek leaves plucked clean and packed ready for dal or paratha.'),
  makeLeafyVeg('L03', 'Thotakura', 'Cleaned Greens', 20, 30, 55, IMG_LEAFY_PALAK_BOX, 'Nutritious red & green amaranth leaves washed and packed fresh.'),
  makeLeafyVeg('L04', 'Gongura', 'Cleaned Greens', 22, 34, 62, IMG_LEAFY_PALAK_BOX, 'Tangy Andhra sorrel leaves plucked clean and ready for pachadi or curry.'),
  makeLeafyVeg('L05', 'Coriander', 'Fresh Herbs & Bunches', 18, 30, 55, IMG_LEAFY_HERBS_BOX, 'Aromatic green coriander trimmed cleanly in a moisture-lock box.'),
  makeLeafyVeg('L06', 'Curry Leaves', 'Fresh Herbs & Bunches', 15, 28, 52, IMG_LEAFY_HERBS_BOX, 'Fragrant fresh curry leaves stripped clean and packed for tempering.'),
  makeLeafyVeg('L07', 'Chukakura', 'Cleaned Greens', 22, 34, 62, IMG_LEAFY_PALAK_BOX, 'Fresh tangy sorrel greens cleaned and neatly packed for pappu.'),
  makeLeafyVeg('L08', 'Mulagaku', 'Cleaned Greens', 24, 38, 70, IMG_LEAFY_PALAK_BOX, 'Nutrient-rich drumstick leaves cleaned off stems ready to cook.'),
  makeLeafyVeg('L09', 'Pudina', 'Fresh Herbs & Bunches', 18, 30, 55, IMG_LEAFY_HERBS_BOX, 'Cool fragrant mint leaves plucked fresh and sealed for chutneys & biryani.'),
  makeLeafyVeg('L10', 'Spring Onion', 'Fresh Herbs & Bunches', 22, 36, 66, IMG_LEAFY_HERBS_BOX, 'Crisp chopped green spring onions ready for fried rice, soups, and garnish.'),
  makeLeafyVeg('L11', 'Bachali Kura', 'Cleaned Greens', 22, 34, 62, IMG_LEAFY_PALAK_BOX, 'Fresh tender Malabar spinach cleaned and packed hygienically.'),
  makeLeafyVeg('L12', 'Ponnaganti', 'Cleaned Greens', 24, 36, 66, IMG_LEAFY_PALAK_BOX, 'Healthy green ponnaganti leaves cleaned and packed fresh daily.'),
];

export const SEED_PRODUCTS: Product[] = [
  ...FRESH_VEGGIE_PRODUCTS,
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
