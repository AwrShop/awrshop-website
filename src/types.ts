export interface SocialLinks {
  dialer: string;
  facebook: string;
  instagram: string;
  youtube: string;
}

export interface StorePage {
  title: string;
  content: string;
}

export interface StorePages {
  about: StorePage;
  terms: StorePage;
  contact: StorePage;
}

export interface GitHubConfig {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  autoLoadPublic: boolean;
}

export interface SiteSettings {
  id: string;
  brandName: string;
  tagline: string;
  logo: string;
  whatsappNumber: string;
  dialerNumber: string;
  deliveryCharge: number;
  freeDeliveryThreshold?: number;
  pickupEnabled?: boolean;
  pickupStoreName?: string;
  pickupAddress?: string;
  pickupHours?: string;
  pickupMapUrl?: string;
  upiOwnerName: string;
  upiId: string;
  upiQrImage: string;
  footerText: string;
  adminPasswordHash: string;
  socials: SocialLinks;
  pages: StorePages;
  github?: GitHubConfig;
}

export interface HeroSlide {
  id: string;
  title?: string;
  subtitle?: string;
  cta?: string;
  categoryId?: string;
  linkUrl?: string;
  image: string;
  order?: number;
}

export interface AdBanner {
  id: string;
  title?: string;
  subtitle?: string;
  linkUrl?: string;
  image: string;
  order?: number;
}

export interface Category {
  id: string;
  name: string;
  image: string;
  subcategories: string[];
  comingSoon?: boolean;
  order?: number;
}

export interface Product {
  id: string;
  title: string;
  categoryId: string;
  subcategory: string;
  quantity?: string;
  price: number;
  originalPrice: number;
  inStock: boolean;
  description: string;
  image: string;
  images?: string[];
}

export interface Review {
  id: string;
  name: string;
  rating: number;
  date: string;
  status: 'approved' | 'pending';
  reply: string;
  comment: string;
}

export interface UserRecord {
  id: string;
  authUid?: string;
  name: string;
  mobile: string;
  passwordHash?: string;
  address?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthUser {
  name: string;
  mobile: string;
  address?: string;
}

export interface CartItem {
  id: string;
  productId: string;
  title: string;
  price: number;
  image: string;
  qty: number;
}

export interface Order {
  id: string;
  userUid?: string;
  userMobile?: string;
  customerName: string;
  mobile?: string;
  address?: string;
  deliveryMode?: 'delivery' | 'pickup';
  items: CartItem[];
  total: number;
  paymentMethod: string;
  status: 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';
  createdAt: string;
}

export interface StorageBreakdownItem {
  store: string;
  label: string;
  bytes: number;
  count: number;
}

export interface StorageReport {
  totalBytes: number;
  formatted: string;
  idbBytes: number;
  localStorageBytes: number;
  breakdown: StorageBreakdownItem[];
}

export interface AwrShopSnapshot {
  version: number;
  exportedAt: string;
  settings: SiteSettings;
  heroSlides: HeroSlide[];
  adBanners: AdBanner[];
  categories: Category[];
  products: Product[];
  reviews: Review[];
}

export type ActiveView = 'home' | 'category' | 'search' | 'orders';
export type AdminTab =
  | 'general'
  | 'banners'
  | 'categories'
  | 'products'
  | 'reviews'
  | 'orders'
  | 'users'
  | 'pages'
  | 'cloud';
export type InfoPageKey = 'about' | 'terms' | 'contact';
