import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Facebook,
  Instagram,
  MessageCircle,
  PenLine,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Star,
  X,
  Youtube,
} from 'lucide-react';
import type {
  ActiveView,
  AdBanner,
  AuthUser,
  CartItem,
  Category,
  HeroSlide,
  InfoPageKey,
  Order,
  Product,
  Review,
  SiteSettings,
  UserRecord,
} from './types';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  formatCurrency,
  verifyPassword,
} from './lib/crypto';
import {
  idbClear,
  idbDelete,
  idbGet,
  idbGetAll,
  idbPut,
  idbReplaceAll,
  openDB,
} from './lib/db';
import {
  OperationType,
  SITE_SETTINGS_DOC_ID,
  auth,
  checkAdminDocExists,
  db,
  extractMobileFromCustomerEmail,
  fetchCloudUserProfile,
  getCloudOrderStatuses,
  handleFirestoreError,
  isCustomerAuthUser,
  isFirebaseAdminEmailVerified,
  isQuotaExceededError,
  normalizeMobileKey,
  registerCustomerAccount,
  saveCloudOrder,
  saveCloudReviewSubmission,
  saveCloudUserAddress,
  seedCloudCatalogIfMissing,
  signInAdminWithPassword,
  signInCustomerAccount,
  signOutFirebase,
} from './lib/firebase';
import {
  DEFAULT_LOGO_SVG,
  DEFAULT_UPI_QR_IMAGE,
  DEFAULT_UPI_QR_SVG,
  SEED_AD_BANNERS,
  SEED_CATEGORIES,
  SEED_HERO_SLIDES,
  SEED_PRODUCTS,
  SEED_REVIEWS,
  SEED_SETTINGS,
} from './lib/seedData';
import { Header } from './components/Header';
import { MobileBottomNav, type MobileNavKey } from './components/MobileBottomNav';
import { ProductModal, type ProductVariantChoice } from './components/ProductModal';
import { CartDrawer, formatWhatsAppPhone } from './components/CartDrawer';
import { AuthModal } from './components/AuthModal';
import { InfoModal } from './components/InfoModal';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({
    default: m.AdminDashboard,
  }))
);

interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

export default function App() {
  const [settings, setSettings] = useState<SiteSettings>(SEED_SETTINGS);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(SEED_HERO_SLIDES);
  const [adBanners, setAdBanners] = useState<AdBanner[]>(SEED_AD_BANNERS);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [allReviews, setAllReviews] = useState<Review[]>(SEED_REVIEWS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [comingSoonCategory, setComingSoonCategory] = useState<Category | null>(
    null
  );

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [adminDocOk, setAdminDocOk] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [cloudQuotaExceeded, setCloudQuotaExceeded] = useState(false);
  const isAdmin = isFirebaseAdminEmailVerified(fbUser) || adminDocOk;

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [navHighlight, setNavHighlight] = useState<ActiveView>('home');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('__ALL__');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroIndex, setHeroIndex] = useState(0);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [infoPageKey, setInfoPageKey] = useState<InfoPageKey | null>(null);

  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [visitorCounts, setVisitorCounts] = useState({ today: 0, total: 0 });
  const [expandedUserOrderId, setExpandedUserOrderId] = useState<string | null>(
    null
  );
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  const reviewsRef = useRef<HTMLDivElement | null>(null);
  const categoriesRef = useRef<HTMLElement | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2800);
    },
    []
  );

  const reloadState = useCallback(async () => {
    try {
      const rawSettings =
        (await idbGet<SiteSettings>('settings', 'site_settings')) ||
        SEED_SETTINGS;
      const cleanPhone =
        String(rawSettings.whatsappNumber || rawSettings.dialerNumber || '9059085972').replace(/\D/g, '') ||
        '9059085972';
      const mergedSettings: SiteSettings = {
        ...SEED_SETTINGS,
        ...rawSettings,
        whatsappNumber: cleanPhone,
        dialerNumber: String(rawSettings.dialerNumber || cleanPhone).replace(/\D/g, '') || cleanPhone,
        upiQrImage:
          !rawSettings.upiQrImage || rawSettings.upiQrImage === DEFAULT_UPI_QR_SVG
            ? DEFAULT_UPI_QR_IMAGE
            : rawSettings.upiQrImage,
        socials: {
          ...SEED_SETTINGS.socials,
          ...(rawSettings.socials || {}),
          dialer: `tel:${String(rawSettings.dialerNumber || cleanPhone).replace(/\D/g, '') || cleanPhone}`,
        },
        github: {
          owner: rawSettings.github?.owner?.trim() || 'AwrShop',
          repo:
            !rawSettings.github?.repo?.trim() ||
            rawSettings.github.repo.trim() === 'Awrshop'
              ? 'awrshop-website'
              : rawSettings.github.repo.trim(),
          branch: rawSettings.github?.branch?.trim() || 'main',
          filePath:
            rawSettings.github?.filePath?.trim() || 'data/awrshop-db.json',
          autoLoadPublic: rawSettings.github?.autoLoadPublic ?? true,
        },
        pages: {
          about: {
            ...SEED_SETTINGS.pages.about,
            ...(rawSettings.pages?.about || {}),
          },
          terms: {
            ...SEED_SETTINGS.pages.terms,
            ...(rawSettings.pages?.terms || {}),
          },
          contact: {
            ...SEED_SETTINGS.pages.contact,
            ...(rawSettings.pages?.contact || {}),
          },
        },
      };
      setSettings(mergedSettings);

      const h = (await idbGetAll<HeroSlide>('heroSlides')).sort(
        (a, b) => (a.order ?? 999) - (b.order ?? 999)
      );
      const a = (await idbGetAll<AdBanner>('adBanners')).sort(
        (x, y) => (x.order ?? 999) - (y.order ?? 999)
      );
      const c = (await idbGetAll<Category>('categories')).sort(
        (x, y) => (x.order ?? 999) - (y.order ?? 999)
      );
      const p = await idbGetAll<Product>('products');
      const r = (await idbGetAll<Review>('reviews')).sort(
        (x, y) => new Date(y.date).getTime() - new Date(x.date).getTime()
      );
      const o = (await idbGetAll<Order>('orders')).sort(
        (x, y) =>
          new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()
      );
      const u = await idbGetAll<UserRecord>('users').catch(() => []);
      const rawCart = await idbGetAll<CartItem>('cart');

      setHeroSlides(h);
      setAdBanners(a);
      setCategories(c);
      setProducts(p);
      setAllReviews(r);
      setOrders(o);
      setUsers(u);
      setCart(rawCart);
      return { settings: mergedSettings, products: p };
    } catch {
      return { settings: SEED_SETTINGS, products: SEED_PRODUCTS };
    }
  }, []);

  // Track Firebase Auth readiness, admin role, and cross-device customer session
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      if (!user) {
        setAdminDocOk(false);
        setAuthReady(true);
        return;
      }
      if (isCustomerAuthUser(user)) {
        setAdminDocOk(false);
        const mobile = extractMobileFromCustomerEmail(user.email);
        if (mobile) {
          const profile = await fetchCloudUserProfile(mobile);
          let localAddr = '';
          try {
            localAddr = localStorage.getItem(`awrshop_addr_${mobile}`) || '';
          } catch {
            localAddr = '';
          }
          if (profile) {
            const addr = (profile.address || '').trim() || localAddr;
            const restored: AuthUser = {
              name: profile.name,
              mobile: profile.mobile,
              address: addr,
            };
            setCurrentUser(restored);
            try {
              localStorage.setItem('awrshop_user', JSON.stringify(restored));
              if (addr) localStorage.setItem(`awrshop_addr_${profile.mobile}`, addr);
            } catch {
              // Ignore storage errors
            }
          }
        }
        setAuthReady(true);
        return;
      }
      if (isFirebaseAdminEmailVerified(user)) {
        setAdminDocOk(true);
      } else {
        setAdminDocOk(await checkAdminDocExists(user.uid));
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Boot app: seed local IndexedDB offline cache if empty, restore customer session & visitor count
  useEffect(() => {
    let mounted = true;
    const seedIfEmpty = async <T extends { id: string }>(
      store: Parameters<typeof idbGetAll>[0],
      items: T[]
    ) => {
      const existing = await idbGetAll<T>(store);
      if (!existing.length) {
        for (const item of items) {
          await idbPut(store, item);
        }
      }
    };

    (async () => {
      try {
        await openDB();
        const existingSettings = await idbGet<SiteSettings>(
          'settings',
          'site_settings'
        );
        if (!existingSettings) {
          await idbPut('settings', SEED_SETTINGS);
        }
        await seedIfEmpty('heroSlides', SEED_HERO_SLIDES);
        await seedIfEmpty('adBanners', SEED_AD_BANNERS);
        await seedIfEmpty('categories', SEED_CATEGORIES);
        await seedIfEmpty('products', SEED_PRODUCTS);
        await seedIfEmpty('reviews', SEED_REVIEWS);

        await reloadState();

        // Handle deep link from shared product URL (?product=<id> or /p/<id>)
        const params = new URLSearchParams(window.location.search);
        const pathMatch = window.location.pathname.match(/^\/p\/([^/]+)/);
        const sharedId =
          params.get('product') || (pathMatch ? decodeURIComponent(pathMatch[1]) : '');
        if (sharedId && mounted) {
          const allProds = await idbGetAll<Product>('products');
          const match = allProds.find((item) => item.id === sharedId);
          if (match) setSelectedProduct(match);
        }
      } catch {
        // Fallback stays on seeded React state
      }

      // Restore customer session (admin session comes strictly from Firebase Auth)
      try {
        const savedUser = localStorage.getItem('awrshop_user');
        if (savedUser && mounted) setCurrentUser(JSON.parse(savedUser));
        localStorage.removeItem('awrshop_admin');
      } catch {
        // Ignore storage errors
      }

      // Visitor count
      try {
        const todayKey = new Date().toISOString().split('T')[0];
        const stats = JSON.parse(
          localStorage.getItem('awrshop_visitor_stats') ||
            '{"total":0,"byDate":{}}'
        ) as { total: number; byDate: Record<string, number> };
        if (!sessionStorage.getItem('awrshop_visit_counted')) {
          stats.total = Number(stats.total || 0) + 1;
          stats.byDate[todayKey] = Number(stats.byDate[todayKey] || 0) + 1;
          localStorage.setItem('awrshop_visitor_stats', JSON.stringify(stats));
          sessionStorage.setItem('awrshop_visit_counted', '1');
        }
        if (mounted) {
          setVisitorCounts({
            today: Number(stats.byDate[todayKey] || 0),
            total: Number(stats.total || 0),
          });
        }
      } catch {
        // Ignore storage errors
      }
    })();

    return () => {
      mounted = false;
    };
  }, [reloadState]);

  // 1) Low-read public catalog sync: checks only 1 doc (siteSettings/main) to see if Admin updated anything.
  // Avoids re-reading every product/banner/category on every visit, refresh, or login/logout.
  useEffect(() => {
    let active = true;
    const CHECK_TTL_MS = 2 * 60 * 1000;
    const VERSION_KEY = 'awrshop_catalog_version';
    const CHECKED_KEY = 'awrshop_catalog_checked_at';

    const handleCatalogErr = (op: OperationType, path: string, err: unknown) => {
      if (isQuotaExceededError(err)) {
        if (active) {
          setCloudQuotaExceeded(true);
          setCloudConnected(false);
        }
        return;
      }
      if (active) setCloudConnected(false);
      try {
        handleFirestoreError(err, op, path);
      } catch {
        // Keep cached IndexedDB data alive while offline
      }
    };

    const getVersionStamp = (raw: unknown): string => {
      if (!raw) return '';
      if (typeof raw === 'object' && raw !== null && 'toMillis' in raw) {
        const fn = (raw as { toMillis?: () => number }).toMillis;
        if (typeof fn === 'function') return String(fn.call(raw));
      }
      return String(raw);
    };

    const syncPublicCatalog = async () => {
      try {
        const savedVersion = localStorage.getItem(VERSION_KEY) || '';
        const lastChecked = Number(localStorage.getItem(CHECKED_KEY) || 0);
        const localProds = await idbGetAll<Product>('products').catch(() => []);
        const hasLocalCatalog = localProds.length > 0 && Boolean(savedVersion);

        // Skip even the 1-doc read if checked very recently and we have a synced copy
        if (hasLocalCatalog && Date.now() - lastChecked < CHECK_TTL_MS) {
          setCloudConnected(true);
          return;
        }

        const settingsSnap = await getDoc(doc(db, 'siteSettings', SITE_SETTINGS_DOC_ID));
        if (!active) return;
        setCloudConnected(true);
        setCloudQuotaExceeded(false);
        localStorage.setItem(CHECKED_KEY, String(Date.now()));

        if (!settingsSnap.exists()) return;
        const d = settingsSnap.data() as Record<string, unknown>;
        const liveWa =
          String(d.whatsappNumber || d.dialerNumber || SEED_SETTINGS.whatsappNumber).replace(/\D/g, '') ||
          SEED_SETTINGS.whatsappNumber;
        const liveDialer =
          String(d.dialerNumber || liveWa).replace(/\D/g, '') || liveWa;
        const rawQr = String(d.upiQrImage ?? SEED_SETTINGS.upiQrImage);
        const merged: SiteSettings = {
          ...SEED_SETTINGS,
          brandName: String(d.brandName ?? SEED_SETTINGS.brandName),
          tagline: String(d.tagline ?? SEED_SETTINGS.tagline),
          logo: String(d.logo ?? SEED_SETTINGS.logo),
          whatsappNumber: liveWa,
          dialerNumber: liveDialer,
          deliveryCharge: Number(d.deliveryCharge ?? SEED_SETTINGS.deliveryCharge),
          freeDeliveryThreshold: Number(
            d.freeDeliveryThreshold ?? SEED_SETTINGS.freeDeliveryThreshold ?? 299
          ),
          pickupEnabled:
            typeof d.pickupEnabled === 'boolean'
              ? d.pickupEnabled
              : SEED_SETTINGS.pickupEnabled ?? true,
          pickupStoreName: String(
            d.pickupStoreName ?? SEED_SETTINGS.pickupStoreName ?? 'AwrShop Store'
          ),
          pickupAddress: String(
            d.pickupAddress ?? SEED_SETTINGS.pickupAddress ?? ''
          ),
          pickupHours: String(
            d.pickupHours ?? SEED_SETTINGS.pickupHours ?? '9:00 AM – 8:00 PM (Daily)'
          ),
          pickupMapUrl: String(
            d.pickupMapUrl ?? SEED_SETTINGS.pickupMapUrl ?? ''
          ),
          upiOwnerName: String(d.upiOwnerName ?? SEED_SETTINGS.upiOwnerName),
          upiId: String(d.upiId ?? SEED_SETTINGS.upiId),
          upiQrImage:
            !rawQr || rawQr === DEFAULT_UPI_QR_SVG
              ? DEFAULT_UPI_QR_IMAGE
              : rawQr,
          footerText: String(d.footerText ?? SEED_SETTINGS.footerText),
          adminPasswordHash: '',
          socials: {
            ...SEED_SETTINGS.socials,
            ...((d.socials as SiteSettings['socials']) || {}),
            dialer: `tel:${liveDialer}`,
          },
          pages: {
            about: {
              ...SEED_SETTINGS.pages.about,
              ...(((d.pages as SiteSettings['pages'])?.about) || {}),
            },
            terms: {
              ...SEED_SETTINGS.pages.terms,
              ...(((d.pages as SiteSettings['pages'])?.terms) || {}),
            },
            contact: {
              ...SEED_SETTINGS.pages.contact,
              ...(((d.pages as SiteSettings['pages'])?.contact) || {}),
            },
          },
          id: 'site_settings',
        };
        setSettings(merged);
        await idbPut('settings', merged).catch(() => undefined);

        const remoteVersion = getVersionStamp(d.updatedAt);
        // Only download the full collections if Admin changed something or this device has no cloud copy yet
        if (hasLocalCatalog && remoteVersion && remoteVersion === savedVersion) {
          return;
        }

        const [heroSnap, adSnap, catSnap, prodSnap, revSnap] = await Promise.all([
          getDocs(query(collection(db, 'heroSlides'), limit(20))),
          getDocs(query(collection(db, 'adBanners'), limit(20))),
          getDocs(query(collection(db, 'categories'), limit(50))),
          getDocs(query(collection(db, 'products'), limit(100))),
          getDocs(
            query(
              collection(db, 'reviews'),
              where('status', '==', 'approved'),
              limit(50)
            )
          ),
        ]);
        if (!active) return;

        if (!heroSnap.empty) {
          const items: HeroSlide[] = heroSnap.docs
            .map((docSnap) => {
              const row = docSnap.data();
              return {
                id: docSnap.id,
                title: row.title as string | undefined,
                subtitle: row.subtitle as string | undefined,
                cta: row.cta as string | undefined,
                categoryId: row.categoryId as string | undefined,
                linkUrl: row.linkUrl as string | undefined,
                image: String(row.image || ''),
                order: Number(row.order ?? 999),
              };
            })
            .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
          setHeroSlides(items);
          await idbReplaceAll('heroSlides', items).catch(() => undefined);
        }

        if (!adSnap.empty) {
          const items: AdBanner[] = adSnap.docs
            .map((docSnap) => {
              const row = docSnap.data();
              return {
                id: docSnap.id,
                title: row.title as string | undefined,
                subtitle: row.subtitle as string | undefined,
                linkUrl: row.linkUrl as string | undefined,
                image: String(row.image || ''),
                order: Number(row.order ?? 999),
              };
            })
            .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
          setAdBanners(items);
          await idbReplaceAll('adBanners', items).catch(() => undefined);
        }

        if (!catSnap.empty) {
          const items: Category[] = catSnap.docs
            .map((docSnap) => {
              const row = docSnap.data();
              return {
                id: docSnap.id,
                name: String(row.name || ''),
                image: String(row.image || ''),
                subcategories: Array.isArray(row.subcategories)
                  ? row.subcategories.map(String)
                  : [],
                comingSoon:
                  typeof row.comingSoon === 'boolean' ? row.comingSoon : undefined,
                order: Number(row.order ?? 999),
              };
            })
            .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
          setCategories(items);
          await idbReplaceAll('categories', items).catch(() => undefined);
        }

        if (!prodSnap.empty) {
          const items: Product[] = prodSnap.docs.map((docSnap) => {
            const row = docSnap.data();
            return {
              id: docSnap.id,
              title: String(row.title || ''),
              categoryId: String(row.categoryId || ''),
              subcategory: String(row.subcategory || ''),
              quantity: row.quantity ? String(row.quantity) : '',
              price: Number(row.price ?? 0),
              originalPrice: Number(row.originalPrice ?? 0),
              inStock: Boolean(row.inStock ?? true),
              description: String(row.description || ''),
              image: String(row.image || ''),
              images: Array.isArray(row.images)
                ? row.images.map(String)
                : [String(row.image || '')],
            };
          });
          setProducts(items);
          await idbReplaceAll('products', items).catch(() => undefined);

          const pathMatch = window.location.pathname.match(/^\/p\/([^/]+)/);
          const sharedId =
            new URLSearchParams(window.location.search).get('product') ||
            (pathMatch ? decodeURIComponent(pathMatch[1]) : '');
          if (sharedId) {
            const found = items.find((item) => item.id === sharedId);
            if (found) setSelectedProduct(found);
          }
        }

        if (!revSnap.empty) {
          const items: Review[] = revSnap.docs
            .map((docSnap) => {
              const row = docSnap.data();
              return {
                id: docSnap.id,
                name: String(row.name || 'Customer'),
                rating: Number(row.rating ?? 5),
                date: String(row.date || ''),
                status:
                  row.status === 'pending'
                    ? ('pending' as const)
                    : ('approved' as const),
                reply: String(row.reply || ''),
                comment: String(row.comment || ''),
              };
            })
            .sort(
              (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
            );
          setAllReviews(items);
          await idbReplaceAll('reviews', items).catch(() => undefined);
        }

        if (remoteVersion) {
          localStorage.setItem(VERSION_KEY, remoteVersion);
        }
      } catch (err) {
        handleCatalogErr(OperationType.GET, `siteSettings/${SITE_SETTINGS_DOC_ID}`, err);
      }
    };

    void syncPublicCatalog();
    return () => {
      active = false;
    };
  }, []);

  // 2) Role-scoped real-time listeners (orders, users, and pending reviews for Admin)
  useEffect(() => {
    if (!authReady) return;
    const unsubs: Array<() => void> = [];

    const onErr = (op: OperationType, path: string) => (err: unknown) => {
      if (isQuotaExceededError(err)) {
        setCloudQuotaExceeded(true);
        setCloudConnected(false);
        return;
      }
      setCloudConnected(false);
      try {
        handleFirestoreError(err, op, path);
      } catch {
        // Keep cached IndexedDB view alive while offline
      }
    };

    const mapCloudOrder = (docSnap: { id: string; data: () => Record<string, unknown> }): Order => {
      const d = docSnap.data();
      const rawCreated = d.createdAt as { toDate?: () => Date } | string | undefined;
      const created =
        rawCreated && typeof rawCreated === 'object' && typeof rawCreated.toDate === 'function'
          ? rawCreated.toDate().toISOString()
          : String(rawCreated || new Date().toISOString());
      return {
        id: docSnap.id,
        userUid: d.userUid ? String(d.userUid) : undefined,
        userMobile: d.userMobile ? String(d.userMobile) : undefined,
        customerName: String(d.customerName || 'Guest'),
        mobile: d.mobile ? String(d.mobile) : undefined,
        address: d.address ? String(d.address) : undefined,
        deliveryMode:
          d.deliveryMode === 'pickup' ? ('pickup' as const) : ('delivery' as const),
        items: Array.isArray(d.items) ? (d.items as CartItem[]) : [],
        total: Number(d.total ?? 0),
        paymentMethod: String(d.paymentMethod || ''),
        status: (d.status || 'Pending') as Order['status'],
        createdAt: created,
      };
    };

    if (isAdmin) {
      // Load all reviews (including pending) once when Admin signs in
      void getDocs(query(collection(db, 'reviews'), limit(100)))
        .then(async (snap) => {
          const items: Review[] = snap.docs
            .map((docSnap) => {
              const row = docSnap.data();
              return {
                id: docSnap.id,
                name: String(row.name || 'Customer'),
                rating: Number(row.rating ?? 5),
                date: String(row.date || ''),
                status:
                  row.status === 'pending'
                    ? ('pending' as const)
                    : ('approved' as const),
                reply: String(row.reply || ''),
                comment: String(row.comment || ''),
              };
            })
            .sort(
              (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
            );
          setAllReviews(items);
          await idbReplaceAll('reviews', items).catch(() => undefined);
        })
        .catch(onErr(OperationType.LIST, 'reviews'));

      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), limit(100)),
          async (snap) => {
            setCloudConnected(true);
            setCloudQuotaExceeded(false);
            if (snap.empty) return;
            const cloudOrders = snap.docs.map(mapCloudOrder);
            const localOrders = await idbGetAll<Order>('orders').catch(() => []);
            const mergedMap = new Map<string, Order>();
            for (const lo of localOrders) mergedMap.set(lo.id, lo);
            for (const co of cloudOrders) mergedMap.set(co.id, co);
            const items = Array.from(mergedMap.values()).sort(
              (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
            );
            setOrders(items);
            await idbReplaceAll('orders', items).catch(() => undefined);
          },
          onErr(OperationType.LIST, 'orders')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(200)),
          async (snap) => {
            const cloudUsers: UserRecord[] = snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                authUid: d.authUid ? String(d.authUid) : undefined,
                name: String(d.name || 'Customer'),
                mobile: String(d.mobile || docSnap.id),
                address: d.address ? String(d.address) : '',
                createdAt: d.createdAt ? String(d.createdAt) : undefined,
              };
            });
            const localUsers = await idbGetAll<UserRecord>('users').catch(() => []);
            const mergedUsers = new Map<string, UserRecord>();
            for (const lu of localUsers) mergedUsers.set(lu.id, lu);
            for (const cu of cloudUsers) mergedUsers.set(cu.id, cu);
            const items = Array.from(mergedUsers.values()).sort((a, b) =>
              String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
            );
            setUsers(items);
            await idbReplaceAll('users', items).catch(() => undefined);
          },
          onErr(OperationType.LIST, 'users')
        )
      );
    } else if (fbUser && isCustomerAuthUser(fbUser)) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), where('userUid', '==', fbUser.uid), limit(25)),
          async (snap) => {
            const cloudOrders = snap.docs.map(mapCloudOrder);
            const localOrders = await idbGetAll<Order>('orders').catch(() => []);
            const mergedMap = new Map<string, Order>();
            for (const lo of localOrders) mergedMap.set(lo.id, lo);
            for (const co of cloudOrders) mergedMap.set(co.id, co);
            const items = Array.from(mergedMap.values()).sort(
              (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime()
            );
            setOrders(items);
            await idbReplaceAll('orders', items).catch(() => undefined);
          },
          onErr(OperationType.LIST, 'orders')
        )
      );
    }

    return () => {
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }, [authReady, isAdmin, fbUser]);

  // Refresh live order statuses set by Admin for the customer's local orders
  const ordersRef = useRef<Order[]>([]);
  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  const refreshOrderStatuses = useCallback(async (manual = false) => {
    const current = ordersRef.current;
    if (!current.length) return;
    if (manual) setRefreshingOrders(true);
    try {
      const ids = current.slice(0, 20).map((o) => o.id);
      const liveMap = await getCloudOrderStatuses(ids);
      let changed = false;
      const updated = current.map((o) => {
        const liveStatus = liveMap[o.id];
        if (liveStatus && liveStatus !== o.status) {
          changed = true;
          return { ...o, status: liveStatus };
        }
        return o;
      });
      if (changed) {
        setOrders(updated);
        for (const o of updated) {
          if (liveMap[o.id] && liveMap[o.id] !== current.find((c) => c.id === o.id)?.status) {
            await idbPut('orders', o).catch(() => undefined);
          }
        }
        if (manual) showToast('Order status updated', 'success');
      } else if (manual) {
        showToast('Orders are up to date', 'info');
      }
    } finally {
      if (manual) setRefreshingOrders(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (activeView === 'orders' && authReady && !isAdmin && ordersRef.current.length > 0) {
      void refreshOrderStatuses(false);
    }
  }, [activeView, authReady, isAdmin, refreshOrderStatuses]);

  // Hero autoplay
  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setHeroIndex((idx) => (idx + 1) % heroSlides.length);
    }, 4800);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const approvedReviews = useMemo(
    () =>
      allReviews
        .filter((r) => (r.status || 'approved') === 'approved')
        .slice(0, 10),
    [allReviews]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, i) => sum + Number(i.qty || 0), 0),
    [cart]
  );

  const userLabel = isAdmin
    ? 'Admin'
    : currentUser
    ? currentUser.name.split(' ')[0]
    : 'User';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      const catName = categoryMap.get(p.categoryId)?.name || '';
      return (
        p.title.toLowerCase().includes(q) ||
        (p.subcategory || '').toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryMap]);

  const handleNavigate = (view: ActiveView) => {
    setSelectedCategoryId(null);
    setSelectedSubcategory('__ALL__');
    setNavHighlight(view);
    if (view === 'category') {
      setActiveView('home');
      setTimeout(() => {
        categoriesRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isComingSoonCategory = useCallback((cat: Category | undefined): boolean => {
    if (!cat) return false;
    if (typeof cat.comingSoon === 'boolean') return cat.comingSoon;
    return ['grocery', 'clothing', 'gadgets'].includes(
      (cat.name || '').trim().toLowerCase()
    );
  }, []);

  const normalizeMobileDigits = (m?: string) => String(m || '').replace(/\D/g, '');

  const userOrdersAll = useMemo(() => {
    if (!currentUser) return [];
    const myDigits = normalizeMobileDigits(currentUser.mobile);
    if (!myDigits) return [];
    return orders
      .filter((o) => normalizeMobileDigits(o.userMobile || o.mobile) === myDigits)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [orders, currentUser]);

  const visibleUserOrders = useMemo(
    () => userOrdersAll.slice(0, 5),
    [userOrdersAll]
  );

  const openCategory = (catId: string) => {
    const targetCat = categoryMap.get(catId);
    if (isComingSoonCategory(targetCat)) {
      setComingSoonCategory(targetCat || null);
      return;
    }
    setSelectedCategoryId(catId);
    setSelectedSubcategory('__ALL__');
    setNavHighlight('category');
    setActiveView('category');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addToCart = async (product: Product, variant?: ProductVariantChoice) => {
    const key = variant
      ? `${String(product.id)}__${variant.label}`
      : String(product.id);
    const title = variant
      ? `${product.title} — ${variant.label}`
      : product.title;
    const price = variant ? Number(variant.price) : Number(product.price);
    const existing = await idbGet<CartItem>('cart', key);
    if (existing) {
      await idbPut('cart', { ...existing, qty: Number(existing.qty || 0) + 1 });
    } else {
      await idbPut('cart', {
        id: key,
        productId: key,
        title,
        price,
        image: product.image,
        qty: 1,
      });
    }
    setCart(await idbGetAll<CartItem>('cart'));
    showToast(`Added "${title}" to cart`, 'success');
  };

  const updateCartQty = async (productId: string, delta: number) => {
    const key = String(productId);
    const item = await idbGet<CartItem>('cart', key);
    if (!item) return;
    const nextQty = Number(item.qty || 0) + delta;
    if (nextQty <= 0) {
      await idbDelete('cart', key);
    } else {
      await idbPut('cart', { ...item, qty: nextQty });
    }
    setCart(await idbGetAll<CartItem>('cart'));
  };

  const clearCart = async () => {
    await idbClear('cart');
    setCart([]);
    showToast('Cart cleared', 'info');
  };

  const placeOrder = async (
    payload: Omit<Order, 'id' | 'createdAt' | 'status'> & { id?: string }
  ) => {
    if (!currentUser) {
      showToast('Please login to place an order', 'info');
      setCartOpen(false);
      setAuthOpen(true);
      return;
    }
    const orderId = (payload.id || '').trim() || 'ORD' + Date.now().toString().slice(-6);
    const { id: _unusedId, ...rest } = payload;
    void _unusedId;
    const order: Order = {
      ...rest,
      id: orderId,
      userUid: fbUser?.uid || auth.currentUser?.uid,
      userMobile: currentUser.mobile,
      customerName: payload.customerName.trim() || currentUser.name,
      mobile: (payload.mobile || currentUser.mobile).trim(),
      deliveryMode: payload.deliveryMode === 'pickup' ? 'pickup' : 'delivery',
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    await idbPut('orders', order);
    if (
      order.deliveryMode !== 'pickup' &&
      order.address &&
      !order.address.startsWith('Store PickUp')
    ) {
      await handleUpdateUserAddress(order.address, true);
    }
    let syncedToCloud = false;
    try {
      await saveCloudOrder(order);
      syncedToCloud = true;
    } catch {
      // Order stays saved locally if offline
    }
    await idbClear('cart');
    setCart([]);
    setOrders(
      (await idbGetAll<Order>('orders')).sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    );
    setCartOpen(false);
    setExpandedUserOrderId(order.id);
    setNavHighlight('orders');
    setActiveView('orders');
    const isWhatsApp = order.paymentMethod.toLowerCase().includes('whatsapp');
    showToast(
      syncedToCloud
        ? isWhatsApp
          ? `Order #${order.id} saved & opened in WhatsApp`
          : `Order #${order.id} placed successfully`
        : `Order #${order.id} saved (offline — will sync once online)`,
      syncedToCloud ? 'success' : 'info'
    );
  };

  const handleUpdateUserAddress = async (address: string, silent = false) => {
    if (!currentUser) return;
    const cleanAddr = address.trim();
    try {
      localStorage.setItem(`awrshop_addr_${currentUser.mobile}`, cleanAddr);
    } catch {
      // Ignore storage errors
    }
    const updatedAuth: AuthUser = { ...currentUser, address: cleanAddr };
    setCurrentUser(updatedAuth);
    try {
      localStorage.setItem('awrshop_user', JSON.stringify(updatedAuth));
    } catch {
      // Ignore storage errors
    }
    try {
      const existing = await idbGet<UserRecord>('users', currentUser.mobile);
      if (existing) {
        await idbPut('users', {
          ...existing,
          address: cleanAddr,
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      // Ignore idb errors
    }
    if (auth.currentUser && isCustomerAuthUser(auth.currentUser)) {
      await saveCloudUserAddress(currentUser.mobile, currentUser.name, cleanAddr).catch(
        () => undefined
      );
    }
    if (!silent) {
      showToast('Delivery address saved for future orders', 'success');
    }
  };

  const getCustomerAuthError = (err: unknown, mode: 'login' | 'register'): string => {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/email-already-in-use') {
      return 'This mobile number is already registered. Please switch to the Login tab.';
    }
    if (code === 'auth/weak-password') {
      return 'Password must be at least 6 characters long.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Please wait a minute and try again.';
    }
    if (code === 'auth/network-request-failed') {
      return 'No internet connection. Please check your network and try again.';
    }
    if (code === 'auth/operation-not-allowed') {
      return mode === 'register'
        ? 'Customer registration is temporarily unavailable. Please contact the store.'
        : 'Customer sign-in is temporarily unavailable. Please contact the store.';
    }
    if (code === 'auth/wrong-password') {
      return 'Incorrect password. Please try again.';
    }
    if (code === 'auth/user-not-found') {
      return 'Account not found. Please register on the Register tab first.';
    }
    if (code === 'auth/invalid-credential') {
      return "Incorrect mobile number or password. If you registered before today's update, please register once on the Register tab so your account works on all devices.";
    }
    return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
  };

  const handleUserRegister = async (
    name: string,
    mobile: string,
    password: string,
    address = ''
  ) => {
    const cleanMobile = normalizeMobileKey(mobile);
    const cleanName = name.trim();
    const cleanAddr = address.trim();
    if (cleanMobile.length < 6) {
      const msg = 'Please enter a valid mobile number (at least 6 digits).';
      showToast(msg, 'error');
      throw new Error(msg);
    }
    if (!cleanName) {
      const msg = 'Please enter your full name.';
      showToast(msg, 'error');
      throw new Error(msg);
    }
    if (password.length < 6) {
      const msg = 'Password must be at least 6 characters long.';
      showToast(msg, 'error');
      throw new Error(msg);
    }
    let cloudUser: UserRecord;
    try {
      cloudUser = await registerCustomerAccount(
        cleanName,
        cleanMobile,
        password,
        cleanAddr
      );
    } catch (err) {
      const msg = getCustomerAuthError(err, 'register');
      showToast(msg, 'error');
      throw new Error(msg);
    }
    await idbPut('users', {
      ...cloudUser,
      updatedAt: new Date().toISOString(),
    }).catch(() => undefined);
    if (cleanAddr) {
      try {
        localStorage.setItem(`awrshop_addr_${cleanMobile}`, cleanAddr);
      } catch {
        // Ignore storage errors
      }
    }
    const user: AuthUser = {
      name: cloudUser.name,
      mobile: cloudUser.mobile,
      address: cloudUser.address || cleanAddr,
    };
    setCurrentUser(user);
    try {
      localStorage.setItem('awrshop_user', JSON.stringify(user));
    } catch {
      // Ignore storage errors
    }
    setAuthOpen(false);
    showToast('Account created & signed in', 'success');
  };

  const handleUserLogin = async (mobile: string, password: string) => {
    const cleanMobile = normalizeMobileKey(mobile);
    if (cleanMobile.length < 6) {
      const msg = 'Please enter a valid mobile number.';
      showToast(msg, 'error');
      throw new Error(msg);
    }
    let cloudUser: UserRecord | null = null;
    let migratedFromLocal = false;
    try {
      cloudUser = await signInCustomerAccount(cleanMobile, password);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password'
      ) {
        const localUser =
          (await idbGet<UserRecord>('users', cleanMobile).catch(() => undefined)) ||
          (await idbGet<UserRecord>('users', mobile.trim()).catch(() => undefined));
        if (localUser?.passwordHash) {
          const validLocal = await verifyPassword(password, localUser.passwordHash);
          if (validLocal) {
            if (password.length < 6) {
              const msg =
                'Please register once on the Register tab with a password of at least 6 characters so your account works on all devices.';
              showToast(msg, 'error');
              throw new Error(msg);
            }
            let legacyAddr = (localUser.address || '').trim();
            if (!legacyAddr) {
              try {
                legacyAddr = localStorage.getItem(`awrshop_addr_${cleanMobile}`) || '';
              } catch {
                legacyAddr = '';
              }
            }
            try {
              cloudUser = await registerCustomerAccount(
                localUser.name,
                cleanMobile,
                password,
                legacyAddr
              );
              migratedFromLocal = true;
            } catch (regErr) {
              const regCode =
                regErr && typeof regErr === 'object' && 'code' in regErr
                  ? String((regErr as { code?: unknown }).code || '')
                  : '';
              const msg =
                regCode === 'auth/email-already-in-use'
                  ? 'Incorrect password. Please try again.'
                  : getCustomerAuthError(regErr, 'register');
              showToast(msg, 'error');
              throw new Error(msg);
            }
          }
        }
      }
      if (!cloudUser) {
        const msg = getCustomerAuthError(err, 'login');
        showToast(msg, 'error');
        throw new Error(msg);
      }
    }

    let savedAddr = (cloudUser.address || '').trim();
    if (!savedAddr) {
      try {
        savedAddr = localStorage.getItem(`awrshop_addr_${cloudUser.mobile}`) || '';
      } catch {
        savedAddr = '';
      }
      if (savedAddr) {
        await saveCloudUserAddress(cloudUser.mobile, cloudUser.name, savedAddr).catch(
          () => undefined
        );
      }
    } else {
      try {
        localStorage.setItem(`awrshop_addr_${cloudUser.mobile}`, savedAddr);
      } catch {
        // Ignore storage errors
      }
    }
    await idbPut('users', {
      id: cloudUser.id,
      authUid: cloudUser.authUid,
      name: cloudUser.name,
      mobile: cloudUser.mobile,
      address: savedAddr,
      createdAt: cloudUser.createdAt,
      updatedAt: new Date().toISOString(),
    }).catch(() => undefined);
    const authUser: AuthUser = {
      name: cloudUser.name,
      mobile: cloudUser.mobile,
      address: savedAddr,
    };
    setCurrentUser(authUser);
    try {
      localStorage.setItem('awrshop_user', JSON.stringify(authUser));
    } catch {
      // Ignore storage errors
    }
    setAuthOpen(false);
    showToast(
      migratedFromLocal
        ? `Welcome back, ${cloudUser.name}! Your account now works on all devices.`
        : `Welcome back, ${cloudUser.name}`,
      'success'
    );
  };

  const handleUserLogout = async () => {
    setCurrentUser(null);
    setExpandedUserOrderId(null);
    localStorage.removeItem('awrshop_user');
    if (!isAdmin && isCustomerAuthUser(auth.currentUser)) {
      await signOutFirebase().catch(() => undefined);
    }
    showToast('Signed out', 'info');
  };

  const handleAdminPasswordLogin = async (password: string) => {
    setAdminBusy(true);
    try {
      const { user, authorized } = await signInAdminWithPassword(password);
      if (!authorized) {
        throw new Error(
          `Password matched, but this admin UID still needs to be added once in Firestore "admins" collection (ID: ${user.uid}).`
        );
      }
      setAdminDocOk(true);
      // One-time auto-seed if cloud database is brand new
      try {
        const seeded = await seedCloudCatalogIfMissing({
          settings,
          heroSlides,
          adBanners,
          categories,
          products,
          reviews: allReviews,
        });
        if (seeded) {
          showToast('Initial store catalog synced to cloud', 'info');
        }
      } catch {
        // Ignore if already seeded or offline
      }
      setAuthOpen(false);
      setAdminOpen(true);
      showToast('Admin dashboard unlocked · live sync active', 'success');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (
        raw.includes('auth/invalid-credential') ||
        raw.includes('auth/wrong-password') ||
        raw.includes('auth/user-not-found')
      ) {
        throw new Error('Invalid admin password.');
      }
      if (raw.includes('auth/operation-not-allowed')) {
        throw new Error(
          'Enable Email/Password sign-in once in Firebase Console → Authentication → Sign-in method.'
        );
      }
      if (raw.includes('auth/too-many-requests')) {
        throw new Error('Too many attempts. Please wait a minute and try again.');
      }
      throw new Error(raw || 'Invalid admin password.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminLogout = async () => {
    await signOutFirebase();
    setAdminDocOk(false);
    setAdminOpen(false);
    showToast('Admin logged out', 'info');
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      showToast('Please login to write a review', 'info');
      setAuthOpen(true);
      return;
    }
    if (!revComment.trim()) return;
    const review: Review = {
      id: 'rev-' + Date.now(),
      name: currentUser.name,
      rating: revRating,
      comment: revComment.trim(),
      reply: '',
      status: 'pending',
      date: new Date().toISOString().split('T')[0],
    };
    await idbPut('reviews', review);
    let synced = false;
    try {
      await saveCloudReviewSubmission(review);
      synced = true;
    } catch {
      // Saved locally if offline
    }
    setRevComment('');
    setReviewFormOpen(false);
    await reloadState();
    showToast(
      synced
        ? 'Review sent for admin approval!'
        : 'Review saved locally (pending connection)',
      synced ? 'success' : 'info'
    );
  };

  const openProduct = (product: Product) => {
    setSelectedProduct(product);
    const url = new URL(window.location.href);
    url.searchParams.set('product', product.id);
    window.history.replaceState({}, '', url.toString());
  };

  const closeProduct = () => {
    setSelectedProduct(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('product');
    if (url.pathname.startsWith('/p/')) {
      url.pathname = '/';
    }
    window.history.replaceState({}, '', url.toString());
  };

  const renderProductCard = (p: Product) => {
    const discount =
      p.originalPrice > p.price
        ? Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)
        : 0;
    return (
      <article
        key={p.id}
        className="product-card bg-surface rounded-2xl overflow-hidden shadow-card border border-amber-900/5 flex flex-col shrink-0 w-[160px] sm:w-[205px]"
      >
        <div
          onClick={() => openProduct(p)}
          className="relative aspect-square overflow-hidden bg-canvas cursor-pointer"
        >
          <img
            src={p.image}
            alt={p.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
          />
          {discount > 0 && (
            <span className="absolute top-2 left-2 bg-terracotta text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm tabular-nums">
              {discount}% OFF
            </span>
          )}
        </div>
        <div className="p-3 flex flex-col flex-1 justify-between gap-2.5 text-center">
          <div>
            <h4
              onClick={() => openProduct(p)}
              className="font-bold text-xs sm:text-sm text-ink line-clamp-2 cursor-pointer hover:text-tealDeep leading-snug"
            >
              {p.title}
            </h4>
            {p.quantity && (
              <p className="text-[11px] font-medium text-sage mt-0.5">
                {p.quantity}
              </p>
            )}
            <div className="flex items-baseline justify-center gap-1.5 mt-1 tabular-nums">
              <span className="font-bold text-sm text-tealDeep">
                {formatCurrency(p.price)}
              </span>
              {p.originalPrice > p.price && (
                <span className="text-[11px] text-muted line-through">
                  {formatCurrency(p.originalPrice)}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => addToCart(p)}
            className="w-full py-2 rounded-xl btn-primary text-white text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add to Cart
          </button>
        </div>
      </article>
    );
  };

  const selectedCategoryObj = selectedCategoryId
    ? categoryMap.get(selectedCategoryId)
    : undefined;
  const categoryProducts = selectedCategoryId
    ? products.filter((p) => p.categoryId === selectedCategoryId)
    : [];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Toasts */}
      <div className="fixed top-20 right-4 z-[9999] flex flex-col gap-2 max-w-xs w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`${
              t.type === 'error'
                ? 'bg-terracotta'
                : t.type === 'info'
                ? 'bg-tealDeep'
                : 'bg-sage'
            } text-white px-4 py-2.5 rounded-2xl shadow-lg text-xs font-semibold fade-in`}
          >
            {t.message}
          </div>
        ))}
      </div>

      {/* Header (with desktop top menu!) */}
      <Header
        brandName={settings.brandName}
        logo={settings.logo}
        fallbackLogo={DEFAULT_LOGO_SVG}
        cartCount={cartCount}
        activeView={activeView}
        userLabel={userLabel}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenCart={() => setCartOpen(true)}
      />

      {cloudQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs text-amber-900 font-medium">
          Your store data is safe — today&apos;s free database read limit has been reached, so live updates are paused until the daily reset (midnight PT).
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        {activeView === 'home' && (
          <div className="space-y-10 fade-in">
            {/* Hero Slider */}
            {heroSlides.length > 0 && (
              <section className="space-y-3">
                <div className="relative rounded-3xl overflow-hidden shadow-painterly bg-canvas">
                  <div
                    className="flex transition-transform duration-700 ease-out"
                    style={{ transform: `translateX(-${heroIndex * 100}%)` }}
                  >
                    {heroSlides.map((slide) => (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => {
                          if (slide.linkUrl) {
                            const a = document.createElement('a');
                            a.href = slide.linkUrl;
                            a.target = '_blank';
                            a.rel = 'noopener noreferrer';
                            a.click();
                          } else if (slide.categoryId) {
                            openCategory(slide.categoryId);
                          }
                        }}
                        className="min-w-full relative h-[180px] sm:h-[280px] md:h-[340px] text-left cursor-pointer"
                      >
                        <img
                          src={slide.image}
                          alt={slide.title || 'Banner'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
                {heroSlides.length > 1 && (
                  <div className="flex items-center justify-center gap-2">
                    {heroSlides.map((s, i) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-label={`Slide ${i + 1}`}
                        onClick={() => setHeroIndex(i)}
                        className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                          i === heroIndex
                            ? 'bg-tealDeep w-6'
                            : 'bg-tealDeep/25 w-2'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Featured Categories */}
            <section ref={categoriesRef} className="space-y-4 scroll-mt-20">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs font-semibold text-terracotta">
                    Curated Aisles
                  </p>
                  <h2 className="font-display brand-emboss text-2xl sm:text-3xl">
                    Featured Categories
                  </h2>
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 sm:gap-4">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openCategory(cat.id)}
                    className="group flex flex-col items-center gap-2 text-center focus:outline-none cursor-pointer"
                  >
                    <div className="w-full aspect-square rounded-2xl overflow-hidden shadow-card border-2 border-white group-hover:border-saffron transition-all bg-white">
                      <img
                        src={cat.image}
                        alt={cat.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <span className="text-xs sm:text-sm font-bold text-ink group-hover:text-tealDeep leading-tight">
                      {cat.name}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Category Product Sliders + Mid Ad Banner */}
            {categories.map((cat, idx) => {
              const comingSoon = isComingSoonCategory(cat);
              const catItems = comingSoon
                ? []
                : products.filter((p) => p.categoryId === cat.id);
              const adBanner =
                idx > 0 && idx % 3 === 0 && adBanners.length > 0
                  ? adBanners[(Math.floor(idx / 3) - 1) % adBanners.length]
                  : null;
              if (!catItems.length && !adBanner) return null;
              return (
                <div key={cat.id} className="space-y-8">
                  {adBanner && (
                    <div className="relative rounded-3xl overflow-hidden shadow-painterly h-[130px] sm:h-[175px]">
                      <img
                        src={adBanner.image}
                        alt={adBanner.title || 'Special collection'}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent flex flex-col justify-center px-6 sm:px-10 text-white">
                        {adBanner.title && (
                          <h3 className="font-display text-xl sm:text-2xl font-bold max-w-md">
                            {adBanner.title}
                          </h3>
                        )}
                        {adBanner.subtitle && (
                          <p className="text-xs sm:text-sm text-white/90 mt-1 max-w-md">
                            {adBanner.subtitle}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                  {catItems.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-end justify-between">
                        <h3 className="font-display text-xl sm:text-2xl font-bold text-tealDeep">
                          {cat.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => openCategory(cat.id)}
                          className="text-xs font-semibold text-terracotta hover:underline cursor-pointer"
                        >
                          See All
                        </button>
                      </div>
                      <div className="flex gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar pb-2">
                        {catItems.map(renderProductCard)}
                      </div>
                    </section>
                  )}
                </div>
              );
            })}

            {/* Customer Reviews */}
            <section className="space-y-3 pt-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-sage">
                    Loved by Customers
                  </p>
                  <h2 className="font-display brand-emboss text-2xl sm:text-3xl">
                    Customer Reviews
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      showToast('Please login to write a review', 'info');
                      setAuthOpen(true);
                      return;
                    }
                    setReviewFormOpen((v) => !v);
                  }}
                  className="px-4 py-2 rounded-xl btn-primary text-white text-xs sm:text-sm font-semibold shrink-0 flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  Write Review
                </button>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  aria-label="Previous review"
                  onClick={() =>
                    reviewsRef.current?.scrollBy({
                      left: -320,
                      behavior: 'smooth',
                    })
                  }
                  className="w-8 h-8 rounded-full bg-white shadow-sm border border-amber-900/10 text-tealDeep hover:bg-tealDeep hover:text-white flex items-center justify-center transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next review"
                  onClick={() =>
                    reviewsRef.current?.scrollBy({
                      left: 320,
                      behavior: 'smooth',
                    })
                  }
                  className="w-8 h-8 rounded-full bg-white shadow-sm border border-amber-900/10 text-tealDeep hover:bg-tealDeep hover:text-white flex items-center justify-center transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {reviewFormOpen && currentUser && (
                <form
                  onSubmit={submitReview}
                  className="bg-surface rounded-2xl p-4 sm:p-5 border border-amber-900/10 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end fade-in"
                >
                  <div className="flex-1 space-y-1.5">
                    <label className="text-xs font-semibold text-tealDeep">
                      Posting as {currentUser.name} (pending admin approval)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={revRating}
                        onChange={(e) => setRevRating(Number(e.target.value))}
                        className="px-3 py-2 rounded-xl bg-white border border-amber-900/15 text-sm"
                      >
                        <option value={5}>5 Stars — Loved it</option>
                        <option value={4}>4 Stars — Very Good</option>
                        <option value={3}>3 Stars — Good</option>
                        <option value={2}>2 Stars — Fair</option>
                        <option value={1}>1 Star — Needs Work</option>
                      </select>
                      <input
                        required
                        value={revComment}
                        onChange={(e) => setRevComment(e.target.value)}
                        placeholder="Write a short comment..."
                        className="px-3 py-2 rounded-xl bg-white border border-amber-900/15 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl btn-primary text-white text-xs sm:text-sm font-semibold shrink-0 cursor-pointer"
                  >
                    Submit Review
                  </button>
                </form>
              )}

              <div
                ref={reviewsRef}
                className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth pb-2"
              >
                {approvedReviews.map((r) => (
                  <div
                    key={r.id}
                    className="snap-start shrink-0 w-full md:w-[calc(33.333%-11px)] bg-surface rounded-2xl p-5 shadow-card border border-amber-900/5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-0.5 text-saffron">
                          {Array.from({ length: 5 }, (_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < r.rating ? 'fill-saffron' : ''
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] text-muted">{r.date}</span>
                      </div>
                      <p className="text-sm text-ink/85 italic leading-relaxed">
                        &ldquo;{r.comment}&rdquo;
                      </p>
                      {r.reply && (
                        <div className="bg-canvas rounded-xl p-2.5 text-xs text-tealDeep">
                          <span className="font-bold">Store Reply:</span>{' '}
                          {r.reply}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 pt-2 border-t border-amber-900/5">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-tealDeep to-sage text-white font-bold text-xs flex items-center justify-center">
                        {r.name.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-bold text-tealDeep">
                        {r.name}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Category Detail View (shows all subcategories separately) */}
        {activeView === 'category' && selectedCategoryObj && (() => {
          const definedSubs = Array.isArray(selectedCategoryObj.subcategories)
            ? selectedCategoryObj.subcategories.filter(Boolean)
            : [];
          const productSubs = categoryProducts
            .map((p) => (p.subcategory || '').trim())
            .filter(Boolean);
          const allSubNames = Array.from(new Set([...definedSubs, ...productSubs]));
          const hasSubcategories = allSubNames.length > 0;
          const otherItems = categoryProducts.filter(
            (p) => !(p.subcategory || '').trim()
          );
          const filteredBySub =
            selectedSubcategory === '__ALL__'
              ? categoryProducts
              : selectedSubcategory === '__OTHER__'
              ? otherItems
              : categoryProducts.filter(
                  (p) => (p.subcategory || '').trim() === selectedSubcategory
                );

          return (
            <div className="space-y-6 fade-in">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleNavigate('home')}
                  className="text-xs sm:text-sm font-semibold text-tealDeep flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back to Home
                </button>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-tealDeep text-center truncate">
                  {selectedCategoryObj.name}
                </h2>
                <span className="w-16 shrink-0" />
              </div>

              {/* Subcategory selector strip */}
              {hasSubcategories && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  <button
                    type="button"
                    onClick={() => setSelectedSubcategory('__ALL__')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                      selectedSubcategory === '__ALL__'
                        ? 'bg-tealDeep text-white border-tealDeep shadow-sm'
                        : 'bg-white text-tealDeep border-amber-900/15 hover:bg-canvas'
                    }`}
                  >
                    All ({categoryProducts.length})
                  </button>
                  {allSubNames.map((sub) => {
                    const count = categoryProducts.filter(
                      (p) => (p.subcategory || '').trim() === sub
                    ).length;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setSelectedSubcategory(sub)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                          selectedSubcategory === sub
                            ? 'bg-tealDeep text-white border-tealDeep shadow-sm'
                            : 'bg-white text-tealDeep border-amber-900/15 hover:bg-canvas'
                        }`}
                      >
                        {sub} ({count})
                      </button>
                    );
                  })}
                  {otherItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedSubcategory('__OTHER__')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                        selectedSubcategory === '__OTHER__'
                          ? 'bg-tealDeep text-white border-tealDeep shadow-sm'
                          : 'bg-white text-tealDeep border-amber-900/15 hover:bg-canvas'
                      }`}
                    >
                      Other ({otherItems.length})
                    </button>
                  )}
                </div>
              )}

              {categoryProducts.length === 0 ? (
                <div className="bg-surface rounded-2xl p-10 text-center text-muted text-sm shadow-card">
                  No products in this category yet.
                </div>
              ) : selectedSubcategory !== '__ALL__' ? (
                filteredBySub.length === 0 ? (
                  <div className="bg-surface rounded-2xl p-10 text-center text-muted text-sm shadow-card">
                    No products in &ldquo;
                    {selectedSubcategory === '__OTHER__'
                      ? 'Other'
                      : selectedSubcategory}
                    &rdquo; yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 justify-items-center">
                    {filteredBySub.map(renderProductCard)}
                  </div>
                )
              ) : hasSubcategories ? (
                <div className="space-y-8">
                  {allSubNames.map((sub) => {
                    const subItems = categoryProducts.filter(
                      (p) => (p.subcategory || '').trim() === sub
                    );
                    if (subItems.length === 0) return null;
                    return (
                      <section key={sub} className="space-y-3">
                        <div className="flex items-end justify-between border-b border-amber-900/10 pb-1.5">
                          <h3 className="font-display text-xl sm:text-2xl font-bold text-tealDeep">
                            {sub}{' '}
                            <span className="text-xs font-sans font-semibold text-muted">
                              ({subItems.length})
                            </span>
                          </h3>
                          <button
                            type="button"
                            onClick={() => setSelectedSubcategory(sub)}
                            className="text-xs font-semibold text-terracotta hover:underline cursor-pointer"
                          >
                            View only
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 justify-items-center">
                          {subItems.map(renderProductCard)}
                        </div>
                      </section>
                    );
                  })}
                  {otherItems.length > 0 && (
                    <section className="space-y-3">
                      <div className="flex items-end justify-between border-b border-amber-900/10 pb-1.5">
                        <h3 className="font-display text-xl sm:text-2xl font-bold text-tealDeep">
                          Other Items{' '}
                          <span className="text-xs font-sans font-semibold text-muted">
                            ({otherItems.length})
                          </span>
                        </h3>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 justify-items-center">
                        {otherItems.map(renderProductCard)}
                      </div>
                    </section>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 justify-items-center">
                  {categoryProducts.map(renderProductCard)}
                </div>
              )}
            </div>
          );
        })()}

        {/* Search View */}
        {activeView === 'search' && (
          <div className="max-w-2xl mx-auto space-y-4 fade-in">
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products, categories..."
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-amber-900/15 shadow-card text-sm focus:outline-none focus:border-tealDeep"
              />
            </div>
            <div className="bg-surface rounded-2xl divide-y divide-amber-900/10 shadow-card border border-amber-900/5 overflow-hidden">
              {searchResults.length === 0 ? (
                <div className="p-8 text-center text-muted text-sm">
                  No matching products found.
                </div>
              ) : (
                searchResults.map((p) => {
                  const catName =
                    categoryMap.get(p.categoryId)?.name || 'General';
                  return (
                    <div
                      key={p.id}
                      onClick={() => openProduct(p)}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-amber-50/70 cursor-pointer transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={p.image}
                          alt={p.title}
                          className="w-12 h-12 rounded-xl object-cover bg-canvas shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-ink truncate">
                            {p.title}
                          </p>
                          <p className="text-xs text-muted truncate">
                            {catName}
                            {p.subcategory ? ` · ${p.subcategory}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-bold text-tealDeep tabular-nums">
                          {formatCurrency(p.price)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            addToCart(p);
                          }}
                          className="px-3 py-1.5 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Orders View (strictly scoped to logged-in user, latest 5 orders only) */}
        {activeView === 'orders' && (
          <div className="max-w-2xl mx-auto space-y-4 fade-in">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-tealDeep">
                Your Orders
              </h2>
              {currentUser && visibleUserOrders.length > 0 && !isAdmin && (
                <button
                  type="button"
                  disabled={refreshingOrders}
                  onClick={() => void refreshOrderStatuses(true)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-amber-900/15 text-xs font-semibold text-tealDeep flex items-center gap-1.5 hover:bg-amber-50 transition cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshingOrders ? 'animate-spin' : ''}`}
                  />
                  Refresh
                </button>
              )}
            </div>
            {!currentUser ? (
              <div className="bg-surface rounded-2xl p-10 text-center space-y-3 shadow-card">
                <p className="text-sm text-muted">
                  Please login with your mobile number to view your orders.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="px-5 py-2.5 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                >
                  Login to View Orders
                </button>
              </div>
            ) : visibleUserOrders.length === 0 ? (
              <div className="bg-surface rounded-2xl p-10 text-center text-muted text-sm shadow-card">
                No orders placed from {currentUser.mobile} yet.
              </div>
            ) : (
              <>
                {userOrdersAll.length > 5 && (
                  <p className="text-xs text-muted font-medium">
                    Showing your last 5 orders ({userOrdersAll.length} total).
                  </p>
                )}
                {visibleUserOrders.map((o) => {
                const isOpen = expandedUserOrderId === o.id;
                const itemsList = Array.isArray(o.items) ? o.items : [];
                const pmLower = String(o.paymentMethod || '').toLowerCase();
                const typeBadge = pmLower.includes('whatsapp')
                  ? {
                      label: 'WhatsApp Order',
                      cls: 'bg-green-50 text-green-700 border-green-200',
                    }
                  : pmLower.includes('upi')
                  ? {
                      label: 'UPI Order',
                      cls: 'bg-tealDeep/10 text-tealDeep border-tealDeep/20',
                    }
                  : pmLower.includes('cod')
                  ? {
                      label: 'COD Order',
                      cls: 'bg-amber-50 text-amber-800 border-amber-200',
                    }
                  : {
                      label: o.paymentMethod || 'Order',
                      cls: 'bg-canvas text-ink/80 border-amber-900/15',
                    };
                const statusCls =
                  o.status === 'Delivered'
                    ? 'bg-green-50 text-green-700 border-green-200'
                    : o.status === 'Shipped'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : o.status === 'Confirmed'
                    ? 'bg-tealDeep/10 text-tealDeep border-tealDeep/20'
                    : o.status === 'Cancelled'
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-terracotta/10 text-terracotta border-terracotta/20';

                return (
                  <div
                    key={o.id}
                    className="bg-surface rounded-2xl shadow-card border border-amber-900/10 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedUserOrderId((prev) =>
                          prev === o.id ? null : o.id
                        )
                      }
                      className="w-full p-4 text-left space-y-1.5 cursor-pointer"
                      aria-expanded={isOpen}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm text-tealDeep">
                            #{o.id}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${typeBadge.cls}`}
                          >
                            {typeBadge.label}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${statusCls}`}
                        >
                          {o.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {o.createdAt.split('T')[0]} · {o.paymentMethod} ·{' '}
                        {itemsList.length} item{itemsList.length === 1 ? '' : 's'}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-ink tabular-nums">
                          Total: {formatCurrency(o.total)}
                        </p>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-tealDeep">
                          {isOpen ? 'Hide items' : 'View items'}
                          {isOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-2 border-t border-amber-900/10 bg-canvas/50 space-y-3 fade-in">
                        {(o.address || o.createdAt) && (
                          <div className="text-xs text-ink/85 space-y-0.5">
                            {o.createdAt && (
                              <p className="text-[11px] text-muted">
                                Placed: {new Date(o.createdAt).toLocaleString()}
                              </p>
                            )}
                            {o.address && (
                              <p>
                                <strong className="text-tealDeep">
                                  Delivery Address:
                                </strong>{' '}
                                {o.address}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="space-y-2">
                          <p className="text-[11px] font-bold text-tealDeep">
                            Items ({itemsList.length})
                          </p>
                          {itemsList.length === 0 ? (
                            <p className="text-xs text-muted">
                              No items recorded for this order.
                            </p>
                          ) : (
                            itemsList.map((item, idx) => (
                              <div
                                key={(item.productId || item.id || 'item') + idx}
                                className="flex items-center justify-between gap-3 bg-white p-2.5 rounded-xl border border-amber-900/10"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {item.image && (
                                    <img
                                      src={item.image}
                                      alt={item.title}
                                      className="w-10 h-10 rounded-lg object-cover bg-canvas shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-ink truncate">
                                      {item.title}
                                    </p>
                                    <p className="text-[11px] text-muted tabular-nums">
                                      Qty: {item.qty} × {formatCurrency(item.price)}
                                    </p>
                                  </div>
                                </div>
                                <span className="text-xs font-bold text-tealDeep tabular-nums shrink-0">
                                  {formatCurrency(item.price * item.qty)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              </>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-tealDeep text-white/90 pt-5 pb-24 md:pb-6 mt-auto rounded-t-[1.25rem] shadow-painterly">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(['about', 'terms', 'contact'] as InfoPageKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setInfoPageKey(key)}
                className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-semibold text-white whitespace-nowrap transition cursor-pointer"
              >
                {settings.pages[key].title}
              </button>
            ))}
          </div>

          <p className="text-xs text-white/85 max-w-md mx-auto leading-snug">
            {settings.tagline}
          </p>

          <div className="flex items-center justify-center gap-2.5">
            <a
              href={`tel:${(settings.dialerNumber || settings.whatsappNumber || '9059085972').replace(/\D/g, '') || '9059085972'}`}
              aria-label="Call us"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-sage text-white flex items-center justify-center transition"
            >
              <Phone className="w-3.5 h-3.5" />
            </a>
            <a
              href={`https://wa.me/${formatWhatsAppPhone(settings.whatsappNumber)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-green-500 text-white flex items-center justify-center transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </a>
            <a
              href={settings.socials.facebook}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-blue-600 text-white flex items-center justify-center transition"
            >
              <Facebook className="w-3.5 h-3.5" />
            </a>
            <a
              href={settings.socials.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-pink-600 text-white flex items-center justify-center transition"
            >
              <Instagram className="w-3.5 h-3.5" />
            </a>
            <a
              href={settings.socials.youtube}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-red-600 text-white flex items-center justify-center transition"
            >
              <Youtube className="w-3.5 h-3.5" />
            </a>
          </div>

          <p className="text-[11px] text-white/65">{settings.footerText}</p>
        </div>
      </footer>

      {/* Mobile-only sticky bottom menu */}
      <MobileBottomNav
        activeView={activeView}
        activeNav={(authOpen ? 'auth' : navHighlight) as MobileNavKey}
        userLabel={userLabel}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthOpen(true)}
      />

      {/* Modals & Drawers */}
      <ProductModal
        product={selectedProduct}
        category={
          selectedProduct
            ? categoryMap.get(selectedProduct.categoryId)
            : undefined
        }
        brandName={settings.brandName}
        onClose={closeProduct}
        onAddToCart={addToCart}
        onBuyNow={async (prod, variant) => {
          await addToCart(prod, variant);
          closeProduct();
          setCartOpen(true);
        }}
        onToast={showToast}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={products}
        categories={categories}
        settings={settings}
        currentUser={currentUser}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onClearCart={clearCart}
        onSaveAddress={(addr) => void handleUpdateUserAddress(addr, true)}
        onPlaceOrder={placeOrder}
        onRequireLogin={() => {
          setCartOpen(false);
          setAuthOpen(true);
        }}
        onToast={showToast}
      />

      <AuthModal
        open={authOpen}
        currentUser={currentUser}
        isAdmin={isAdmin}
        adminBusy={adminBusy}
        onClose={() => setAuthOpen(false)}
        onUserLogin={handleUserLogin}
        onUserRegister={handleUserRegister}
        onUpdateUserAddress={(addr) => handleUpdateUserAddress(addr, false)}
        onUserLogout={handleUserLogout}
        onAdminPasswordLogin={handleAdminPasswordLogin}
        onAdminLogout={handleAdminLogout}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      <InfoModal
        page={infoPageKey ? settings.pages[infoPageKey] : null}
        onClose={() => setInfoPageKey(null)}
      />

      {/* Coming Soon Popup Modal (distinct rich color themes per category) */}
      {comingSoonCategory && (() => {
        const key = (comingSoonCategory.name || '').trim().toLowerCase();
        const theme = key.includes('groc')
          ? {
              bg: 'bg-emerald-100',
              border: 'border-emerald-700',
              accent: 'bg-emerald-800 text-white',
              text: 'text-emerald-950',
              sub: 'text-emerald-900/80',
            }
          : key.includes('cloth')
          ? {
              bg: 'bg-fuchsia-100',
              border: 'border-fuchsia-800',
              accent: 'bg-fuchsia-900 text-white',
              text: 'text-fuchsia-950',
              sub: 'text-fuchsia-900/80',
            }
          : key.includes('gadget')
          ? {
              bg: 'bg-indigo-100',
              border: 'border-indigo-800',
              accent: 'bg-indigo-900 text-white',
              text: 'text-indigo-950',
              sub: 'text-indigo-900/80',
            }
          : key.includes('station')
          ? {
              bg: 'bg-amber-100',
              border: 'border-amber-800',
              accent: 'bg-amber-900 text-white',
              text: 'text-amber-950',
              sub: 'text-amber-900/80',
            }
          : key.includes('accessor')
          ? {
              bg: 'bg-rose-100',
              border: 'border-rose-800',
              accent: 'bg-rose-900 text-white',
              text: 'text-rose-950',
              sub: 'text-rose-900/80',
            }
          : {
              bg: 'bg-teal-100',
              border: 'border-teal-800',
              accent: 'bg-teal-900 text-white',
              text: 'text-teal-950',
              sub: 'text-teal-900/80',
            };
        return (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setComingSoonCategory(null)}
            />
            <div
              className={`relative w-full max-w-md ${theme.bg} border-4 ${theme.border} rounded-3xl p-7 sm:p-9 shadow-2xl text-center space-y-5 fade-in`}
            >
              <button
                type="button"
                onClick={() => setComingSoonCategory(null)}
                aria-label="Close popup"
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 text-ink flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={comingSoonCategory.image}
                alt={comingSoonCategory.name}
                className={`w-24 h-24 mx-auto rounded-2xl object-cover border-4 ${theme.border} shadow-md bg-white`}
              />
              <div className="space-y-2">
                <p className={`text-sm font-extrabold uppercase tracking-[0.2em] ${theme.sub}`}>
                  {comingSoonCategory.name}
                </p>
                <h3
                  className={`font-display text-5xl sm:text-6xl font-black tracking-tight uppercase leading-none ${theme.text}`}
                >
                  COMING SOON
                </h3>
                <p className={`text-sm font-semibold pt-2 ${theme.sub}`}>
                  We are curating the best {comingSoonCategory.name.toLowerCase()} collection for you. Stay tuned!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComingSoonCategory(null)}
                className={`px-8 py-3 rounded-2xl ${theme.accent} text-sm font-extrabold tracking-wide shadow-md cursor-pointer hover:opacity-90`}
              >
                Got It
              </button>
            </div>
          </div>
        );
      })()}

      {adminOpen && (
        <Suspense fallback={null}>
          <AdminDashboard
            open={adminOpen}
            settings={settings}
            heroSlides={heroSlides}
            adBanners={adBanners}
            categories={categories}
            products={products}
            allReviews={allReviews}
            orders={orders}
            users={users}
            visitorsToday={visitorCounts.today}
            visitorsTotal={visitorCounts.total}
            cloudConnected={cloudConnected}
            cloudQuotaExceeded={cloudQuotaExceeded}
            adminEmail={fbUser?.email}
            onClose={() => setAdminOpen(false)}
            onLogout={handleAdminLogout}
            onReload={async () => {
              await reloadState();
            }}
            onShareProduct={(p) => {
              setAdminOpen(false);
              openProduct(p);
            }}
            onToast={showToast}
          />
        </Suspense>
      )}
    </div>
  );
}
