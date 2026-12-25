import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Palette,
  Pencil,
  Receipt,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Square,
  Star,
  Store,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminTab,
  AwrShopSnapshot,
  Category,
  HeroSlide,
  Order,
  Product,
  Review,
  SiteSettings,
  StorageReport,
  UserRecord,
} from '../types';
import { formatBytes, formatCurrency } from '../lib/crypto';
import { COMPRESS_PRESETS, compressImageToKB } from '../lib/imageCompressor';
import {
  downloadSnapshotJson,
  parseSnapshotFile,
} from '../lib/githubDb';
import {
  deleteCloudCategory,
  deleteCloudHeroSlide,
  deleteCloudOrder,
  deleteCloudOrdersBulk,
  deleteCloudProduct,
  deleteCloudReview,
  deleteCloudUser,
  isQuotaExceededError,
  saveCloudCategory,
  saveCloudHeroSlide,
  saveCloudProduct,
  saveCloudReview,
  saveCloudSettings,
  syncFullCatalogToCloud,
  updateCloudOrderStatus,
} from '../lib/firebase';
import {
  DEFAULT_LOGO_SVG,
  DEFAULT_UPI_ID,
  DEFAULT_UPI_QR_IMAGE,
  DEFAULT_UPI_QR_SVG,
} from '../lib/seedData';
import { downloadStorefrontHtml } from '../lib/exportHtml';
import {
  idbClear,
  idbDelete,
  idbPut,
  idbReplaceAll,
  measureAwrShopStorage,
  optimizeAwrShopStorage,
} from '../lib/db';

interface AdminDashboardProps {
  open: boolean;
  settings: SiteSettings;
  heroSlides: HeroSlide[];
  adBanners: AwrShopSnapshot['adBanners'];
  categories: Category[];
  products: Product[];
  allReviews: Review[];
  orders: Order[];
  users: UserRecord[];
  visitorsToday: number;
  visitorsTotal: number;
  cloudConnected: boolean;
  cloudQuotaExceeded?: boolean;
  adminEmail?: string | null;
  onClose: () => void;
  onLogout: () => Promise<void>;
  onReload: () => Promise<void>;
  onShareProduct: (product: Product) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const SIDEBAR_TABS: { key: AdminTab; label: string; Icon: typeof Box }[] = [
  { key: 'general', label: 'General & UPI', Icon: SlidersHorizontal },
  { key: 'banners', label: 'Hero Banners', Icon: ImageIcon },
  { key: 'categories', label: 'Categories & Sub', Icon: Layers },
  { key: 'products', label: 'Products', Icon: Box },
  { key: 'reviews', label: 'Reviews', Icon: Star },
  { key: 'orders', label: 'Orders', Icon: Receipt },
  { key: 'users', label: 'Users', Icon: Users },
  { key: 'pages', label: 'Store Pages', Icon: FileText },
  { key: 'cloud', label: 'Cloud Sync', Icon: CloudUpload },
];

export function AdminDashboard({
  open,
  settings,
  heroSlides,
  adBanners,
  categories,
  products,
  allReviews,
  orders,
  users,
  visitorsToday,
  visitorsTotal,
  cloudConnected,
  cloudQuotaExceeded = false,
  adminEmail,
  onClose,
  onLogout,
  onReload,
  onShareProduct,
  onToast,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('general');
  const [storage, setStorage] = useState<StorageReport | null>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);

  // General form state
  const [genForm, setGenForm] = useState({
    brandName: settings.brandName,
    whatsappNumber: settings.whatsappNumber || settings.dialerNumber || '9059085972',
    deliveryCharge: settings.deliveryCharge,
    freeDeliveryThreshold: settings.freeDeliveryThreshold ?? 299,
    pickupEnabled: settings.pickupEnabled !== false,
    pickupStoreName: settings.pickupStoreName || settings.brandName || 'AwrShop Store',
    pickupAddress: settings.pickupAddress || '',
    pickupHours: settings.pickupHours || '9:00 AM – 8:00 PM (Daily)',
    pickupMapUrl: settings.pickupMapUrl || '',
    footerText: settings.footerText,
    tagline: settings.tagline,
    facebook: settings.socials?.facebook || '',
    instagram: settings.socials?.instagram || '',
    youtube: settings.socials?.youtube || '',
    upiOwnerName: settings.upiOwnerName,
    upiId: settings.upiId || DEFAULT_UPI_ID,
    logo: settings.logo,
    upiQrImage:
      !settings.upiQrImage || settings.upiQrImage === DEFAULT_UPI_QR_SVG
        ? DEFAULT_UPI_QR_IMAGE
        : settings.upiQrImage,
  });

  // Hero banner form state
  const [editingHeroId, setEditingHeroId] = useState<string | null>(null);
  const [heroLink, setHeroLink] = useState('');
  const [heroImage, setHeroImage] = useState('');

  // Category form state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catImage, setCatImage] = useState('');
  const [catComingSoon, setCatComingSoon] = useState(false);
  const [subParentCat, setSubParentCat] = useState(categories[0]?.id || '');
  const [subName, setSubName] = useState('');

  // Product form state
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [prdTitle, setPrdTitle] = useState('');
  const [prdCat, setPrdCat] = useState(categories[0]?.id || '');
  const [prdSub, setPrdSub] = useState('');
  const [prdQty, setPrdQty] = useState('250 g');
  const [prdPrice, setPrdPrice] = useState('');
  const [prdOrig, setPrdOrig] = useState('');
  const [prdDesc, setPrdDesc] = useState('');
  const [prdImgs, setPrdImgs] = useState<[string, string, string]>(['', '', '']);

  // Review moderation state
  const [editingRevId, setEditingRevId] = useState<string | null>(null);
  const [editRevText, setEditRevText] = useState('');
  const [replyRevId, setReplyRevId] = useState<string | null>(null);
  const [replyRevText, setReplyRevText] = useState('');

  // Pages form state
  const [aboutText, setAboutText] = useState(settings.pages.about.content);
  const [termsText, setTermsText] = useState(settings.pages.terms.content);
  const [contactText, setContactText] = useState(settings.pages.contact.content);

  const [cloudBusy, setCloudBusy] = useState(false);
  const [lastCompressInfo, setLastCompressInfo] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [showClosedOrders, setShowClosedOrders] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilterDate, setOrderFilterDate] = useState('');
  const [orderFilterMonth, setOrderFilterMonth] = useState('');
  const [orderMinAmount, setOrderMinAmount] = useState('');
  const [orderMaxAmount, setOrderMaxAmount] = useState('');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<{
    label: string;
    itemType: string;
    step: 1 | 2;
    action: () => Promise<void>;
  } | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const refreshStorage = async () => {
    const report = await measureAwrShopStorage();
    setStorage(report);
  };

  useEffect(() => {
    if (open) {
      refreshStorage();
    }
  }, [open, settings, heroSlides, categories, products, allReviews, orders]);

  useEffect(() => {
    setGenForm({
      brandName: settings.brandName,
      whatsappNumber: settings.whatsappNumber || settings.dialerNumber || '9059085972',
      deliveryCharge: settings.deliveryCharge,
      freeDeliveryThreshold: settings.freeDeliveryThreshold ?? 299,
      pickupEnabled: settings.pickupEnabled !== false,
      pickupStoreName: settings.pickupStoreName || settings.brandName || 'AwrShop Store',
      pickupAddress: settings.pickupAddress || '',
      pickupHours: settings.pickupHours || '9:00 AM – 8:00 PM (Daily)',
      pickupMapUrl: settings.pickupMapUrl || '',
      footerText: settings.footerText,
      tagline: settings.tagline,
      facebook: settings.socials?.facebook || '',
      instagram: settings.socials?.instagram || '',
      youtube: settings.socials?.youtube || '',
      upiOwnerName: settings.upiOwnerName,
      upiId: settings.upiId || DEFAULT_UPI_ID,
      logo: settings.logo,
      upiQrImage:
        !settings.upiQrImage || settings.upiQrImage === DEFAULT_UPI_QR_SVG
          ? DEFAULT_UPI_QR_IMAGE
          : settings.upiQrImage,
    });
    setAboutText(settings.pages.about.content);
    setTermsText(settings.pages.terms.content);
    setContactText(settings.pages.contact.content);
  }, [settings]);

  useEffect(() => {
    if (!subParentCat && categories[0]?.id) {
      setSubParentCat(categories[0].id);
    }
    if (!prdCat && categories[0]?.id) {
      setPrdCat(categories[0].id);
    }
  }, [categories, subParentCat, prdCat]);

  if (!open) return null;

  const handleCompressUpload = async (
    file: File | undefined,
    preset: keyof typeof COMPRESS_PRESETS,
    onDone: (dataUrl: string) => void
  ) => {
    if (!file) return;
    try {
      const res = await compressImageToKB(file, COMPRESS_PRESETS[preset]);
      onDone(res.dataUrl);
      const summary = `Compressed ${res.originalKB} KB → ${res.compressedKB} KB${
        res.savedPercent > 0 ? ` (${res.savedPercent}% smaller)` : ''
      }`;
      setLastCompressInfo(summary);
      onToast(summary, 'success');
    } catch {
      onToast('Could not compress that image', 'error');
    }
  };

  const buildSnapshot = (): AwrShopSnapshot => ({
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: {
      ...settings,
      adminPasswordHash: '',
    },
    heroSlides,
    adBanners,
    categories,
    products,
    reviews: allReviews,
  });

  const applySnapshot = async (snap: AwrShopSnapshot) => {
    const mergedSettings: SiteSettings = {
      ...settings,
      ...(snap.settings || {}),
      adminPasswordHash: '',
      id: 'site_settings',
    };
    await idbPut('settings', mergedSettings);
    if (Array.isArray(snap.heroSlides)) {
      await idbReplaceAll('heroSlides', snap.heroSlides);
    }
    if (Array.isArray(snap.adBanners)) {
      await idbReplaceAll('adBanners', snap.adBanners);
    }
    if (Array.isArray(snap.categories)) {
      await idbReplaceAll('categories', snap.categories);
    }
    if (Array.isArray(snap.products)) {
      await idbReplaceAll('products', snap.products);
    }
    if (Array.isArray(snap.reviews)) {
      await idbReplaceAll('reviews', snap.reviews);
    }
    await syncFullCatalogToCloud({
      settings: mergedSettings,
      heroSlides: Array.isArray(snap.heroSlides) ? snap.heroSlides : heroSlides,
      adBanners: Array.isArray(snap.adBanners) ? snap.adBanners : adBanners,
      categories: Array.isArray(snap.categories) ? snap.categories : categories,
      products: Array.isArray(snap.products) ? snap.products : products,
      reviews: Array.isArray(snap.reviews) ? snap.reviews : allReviews,
    });
    await onReload();
    await refreshStorage();
  };

  const runCloudTask = async (
    task: () => Promise<void>,
    successMsg: string
  ) => {
    try {
      await task();
      onToast(successMsg, 'success');
    } catch (err) {
      if (isQuotaExceededError(err)) {
        onToast(
          'Saved on this device · Daily database quota reached (resets midnight PT).',
          'error'
        );
      } else {
        onToast('Saved on this device · Cloud sync failed. Check connection.', 'error');
      }
    }
  };

  // --- Save handlers (instant live sync to every device) ---
  const saveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone =
      genForm.whatsappNumber.replace(/\D/g, '') || '9059085972';
    const updated: SiteSettings = {
      ...settings,
      brandName: genForm.brandName.trim() || 'AwrShop',
      whatsappNumber: cleanPhone,
      dialerNumber: cleanPhone,
      deliveryCharge: Number(genForm.deliveryCharge || 0),
      freeDeliveryThreshold: Math.max(0, Number(genForm.freeDeliveryThreshold ?? 299)),
      pickupEnabled: Boolean(genForm.pickupEnabled),
      pickupStoreName: genForm.pickupStoreName.trim() || genForm.brandName.trim() || 'AwrShop Store',
      pickupAddress: genForm.pickupAddress.trim(),
      pickupHours: genForm.pickupHours.trim(),
      pickupMapUrl: genForm.pickupMapUrl.trim(),
      footerText: genForm.footerText.trim(),
      tagline: genForm.tagline.trim(),
      upiOwnerName: genForm.upiOwnerName.trim(),
      upiId: genForm.upiId.trim() || DEFAULT_UPI_ID,
      logo: genForm.logo,
      upiQrImage: genForm.upiQrImage || DEFAULT_UPI_QR_IMAGE,
      adminPasswordHash: '',
      socials: {
        dialer: `tel:${cleanPhone}`,
        facebook: genForm.facebook.trim() || 'https://facebook.com',
        instagram: genForm.instagram.trim() || 'https://instagram.com',
        youtube: genForm.youtube.trim() || 'https://youtube.com',
      },
    };
    await idbPut('settings', updated);
    await onReload();
    await runCloudTask(() => saveCloudSettings(updated), 'Settings saved & synced live');
  };

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    const existing = heroSlides.find((h) => h.id === editingHeroId);
    if (!heroImage.trim() && !existing?.image) {
      onToast('Upload or paste a banner image', 'error');
      return;
    }
    const slide: HeroSlide = {
      id: existing ? existing.id : 'hero-' + Date.now(),
      title: existing?.title && existing.title !== 'Featured Banner' ? existing.title : '',
      subtitle: existing?.subtitle || '',
      linkUrl: heroLink.trim(),
      order: existing ? existing.order ?? 0 : heroSlides.length,
      image: heroImage.trim() || existing?.image || '',
    };
    await idbPut('heroSlides', slide);
    setEditingHeroId(null);
    setHeroLink('');
    setHeroImage('');
    await onReload();
    await runCloudTask(
      () => saveCloudHeroSlide(slide),
      existing ? 'Banner updated & synced live' : 'Banner added & synced live'
    );
  };

  const moveBanner = async (id: string, dir: number) => {
    const list = [...heroSlides];
    const idx = list.findIndex((x) => x.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    const updatedList = list.map((item, i) => ({ ...item, order: i }));
    for (const item of updatedList) {
      await idbPut('heroSlides', item);
    }
    await onReload();
    await runCloudTask(
      async () => {
        await saveCloudHeroSlide(updatedList[idx]);
        await saveCloudHeroSlide(updatedList[target]);
      },
      'Banner order synced live'
    );
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const existing = categories.find((c) => c.id === editingCatId);
    const cat: Category = {
      id: existing ? existing.id : 'cat-' + Date.now(),
      name: catName.trim(),
      image: catImage.trim() || existing?.image || DEFAULT_LOGO_SVG,
      subcategories: existing ? existing.subcategories : [],
      comingSoon: catComingSoon,
      order: existing ? existing.order ?? 0 : categories.length,
    };
    await idbPut('categories', cat);
    setEditingCatId(null);
    setCatName('');
    setCatImage('');
    setCatComingSoon(false);
    await onReload();
    await runCloudTask(
      () => saveCloudCategory(cat),
      existing ? 'Category updated & synced live' : 'Category added & synced live'
    );
  };

  const addSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === subParentCat);
    if (!cat || !subName.trim()) return;
    const trimmed = subName.trim();
    const updatedCat: Category = {
      ...cat,
      subcategories: [...cat.subcategories, trimmed],
    };
    await idbPut('categories', updatedCat);
    setSubName('');
    await onReload();
    await runCloudTask(
      () => saveCloudCategory(updatedCat),
      `Added "${trimmed}" & synced live`
    );
  };

  const moveCategory = async (id: string, dir: number) => {
    const list = [...categories];
    const idx = list.findIndex((x) => x.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    const updatedList = list.map((item, i) => ({ ...item, order: i }));
    for (const item of updatedList) {
      await idbPut('categories', item);
    }
    await onReload();
    await runCloudTask(
      async () => {
        await saveCloudCategory(updatedList[idx]);
        await saveCloudCategory(updatedList[target]);
      },
      'Category order synced live'
    );
  };

  const moveSub = async (cat: Category, idx: number, dir: number) => {
    const next = [...cat.subcategories];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    const updatedCat: Category = { ...cat, subcategories: next };
    await idbPut('categories', updatedCat);
    await onReload();
    await runCloudTask(
      () => saveCloudCategory(updatedCat),
      'Sub-category order synced live'
    );
  };

  const deleteSub = async (cat: Category, idx: number) => {
    const next = cat.subcategories.filter((_, i) => i !== idx);
    const updatedCat: Category = { ...cat, subcategories: next };
    await idbPut('categories', updatedCat);
    await onReload();
    await runCloudTask(
      () => saveCloudCategory(updatedCat),
      'Sub-category removed & synced live'
    );
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const existing = products.find((p) => p.id === editingProdId);
    const cleanImgs = prdImgs.map((x) => x.trim()).filter(Boolean);
    const primary = cleanImgs[0] || existing?.image || DEFAULT_LOGO_SVG;
    const prod: Product = {
      id: existing ? existing.id : 'p-' + Date.now(),
      title: prdTitle.trim(),
      categoryId: prdCat || categories[0]?.id || '',
      subcategory: prdSub,
      quantity: prdQty.trim(),
      price: Number(prdPrice || 0),
      originalPrice: Number(prdOrig || 0),
      description: prdDesc.trim(),
      image: primary,
      images: cleanImgs.length ? cleanImgs : [primary],
      inStock: true,
    };
    await idbPut('products', prod);
    setEditingProdId(null);
    setPrdTitle('');
    setPrdSub('');
    setPrdQty('250 g');
    setPrdPrice('');
    setPrdOrig('');
    setPrdDesc('');
    setPrdImgs(['', '', '']);
    await onReload();
    await runCloudTask(
      () => saveCloudProduct(prod),
      existing ? 'Product updated & synced live' : 'Product added & synced live'
    );
  };

  const startEditProduct = (p: Product) => {
    setEditingProdId(p.id);
    setPrdTitle(p.title);
    setPrdCat(p.categoryId);
    setPrdSub(p.subcategory || '');
    setPrdQty(p.quantity || '');
    setPrdPrice(String(p.price));
    setPrdOrig(p.originalPrice ? String(p.originalPrice) : '');
    setPrdDesc(p.description || '');
    setPrdImgs([p.image || '', p.images?.[1] || '', p.images?.[2] || '']);
  };

  const savePages = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: SiteSettings = {
      ...settings,
      adminPasswordHash: '',
      pages: {
        about: { title: 'About Us', content: aboutText },
        terms: { title: 'Terms & Policies', content: termsText },
        contact: { title: 'Contact Us', content: contactText },
      },
    };
    await idbPut('settings', updated);
    await onReload();
    await runCloudTask(
      () => saveCloudSettings(updated),
      'Store pages updated & synced live'
    );
  };

  const handleSyncAllNow = async () => {
    setCloudBusy(true);
    try {
      await syncFullCatalogToCloud({
        settings,
        heroSlides,
        adBanners,
        categories,
        products,
        reviews: allReviews,
      });
      onToast('All items synced live across every device', 'success');
    } catch {
      onToast('Cloud sync failed. Check your connection.', 'error');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    setCloudBusy(true);
    try {
      const snap = await parseSnapshotFile(file);
      await applySnapshot(snap);
      onToast('Backup imported & synced live', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Import failed', 'error');
    } finally {
      setCloudBusy(false);
    }
  };

  const selectedCatSubs =
    categories.find((c) => c.id === prdCat)?.subcategories || [];

  return (
    <div className="fixed inset-0 z-[60] bg-canvas overflow-hidden flex flex-col">
      {/* Admin Top Bar */}
      <div className="bg-tealDeep text-white px-4 sm:px-6 h-16 flex items-center justify-between shadow-md shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Palette className="w-5 h-5 text-saffron shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display font-bold text-lg leading-tight truncate">
              {settings.brandName} CMS
            </h2>
            <p className="text-[11px] text-white/75 truncate">
              Live automatic sync across every mobile &amp; desktop
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
          >
            <Store className="w-3.5 h-3.5" />
            Store
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-1.5 rounded-full bg-terracotta hover:bg-terracotta/90 text-xs font-semibold transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Sidebar */}
        <aside className="md:w-56 bg-white border-b md:border-b-0 md:border-r border-amber-900/10 flex md:flex-col overflow-x-auto md:overflow-y-auto no-scrollbar shrink-0 p-2 gap-1">
          {SIDEBAR_TABS.map(({ key, label, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3.5 py-2.5 rounded-xl text-left text-xs sm:text-sm font-semibold whitespace-nowrap flex items-center gap-2.5 transition cursor-pointer ${
                  active
                    ? 'bg-tealDeep/10 text-tealDeep'
                    : 'text-muted hover:bg-canvas'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </aside>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* Exact Metrics Strip */}
          <div className="max-w-4xl mb-5 space-y-2">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-card border border-amber-900/10 text-center">
                <p className="text-xl sm:text-2xl font-bold text-tealDeep tabular-nums">
                  {visitorsToday}
                </p>
                <p className="text-[11px] font-semibold text-muted mt-0.5">
                  Visitors Today
                </p>
              </div>
              <div className="bg-white rounded-2xl p-3 sm:p-4 shadow-card border border-amber-900/10 text-center">
                <p className="text-xl sm:text-2xl font-bold text-terracotta tabular-nums">
                  {visitorsTotal}
                </p>
                <p className="text-[11px] font-semibold text-muted mt-0.5">
                  Total Visitors
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBreakdown((v) => !v)}
                className="bg-white rounded-2xl p-3 sm:p-4 shadow-card border border-amber-900/10 text-center hover:border-sage transition cursor-pointer"
                title="View exact storage breakdown"
              >
                <p className="text-xl sm:text-2xl font-bold text-sage tabular-nums">
                  {storage ? storage.formatted : '0 KB'}
                </p>
                <p className="text-[11px] font-semibold text-muted mt-0.5 flex items-center justify-center gap-1">
                  <HardDrive className="w-3 h-3" />
                  Actual App Data
                </p>
              </button>
            </div>

            {lastCompressInfo && (
              <p className="text-xs font-medium text-sage">
                Latest upload: {lastCompressInfo}
              </p>
            )}

            {showBreakdown && storage && (
              <div className="bg-white rounded-2xl p-4 shadow-card border border-amber-900/10 space-y-2 fade-in">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-tealDeep">
                    Exact Storage Breakdown (Excludes Browser Caches)
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowBreakdown(false)}
                    className="text-muted hover:text-ink cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs tabular-nums">
                  {storage.breakdown.map((item) => (
                    <div
                      key={item.store}
                      className="flex items-center justify-between py-1 px-2.5 rounded-lg bg-canvas"
                    >
                      <span className="text-ink/85">
                        {item.label} ({item.count})
                      </span>
                      <span className="font-semibold text-tealDeep">
                        {formatBytes(item.bytes)}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between py-1 px-2.5 rounded-lg bg-canvas">
                    <span className="text-ink/85">Session &amp; Visitor Keys</span>
                    <span className="font-semibold text-tealDeep">
                      {formatBytes(storage.localStorageBytes)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-900/10">
                  <p className="text-[11px] text-muted">
                    Reviews and user details are compact text; photos and old order thumbnails use most of the space.
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await optimizeAwrShopStorage();
                      await onReload();
                      await refreshStorage();
                      onToast(
                        res.savedBytes > 0
                          ? `Compressed & freed ${formatBytes(res.savedBytes)} (${formatBytes(res.beforeBytes)} → ${formatBytes(res.afterBytes)})`
                          : `Storage already compact (${formatBytes(res.afterBytes)})`,
                        'success'
                      );
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sage text-white text-[11px] font-bold hover:bg-sage/90 cursor-pointer shrink-0"
                  >
                    Optimize &amp; Compress Storage
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Tab 1: General & UPI */}
          {tab === 'general' && (
            <form
              onSubmit={saveGeneral}
              className="max-w-3xl bg-white rounded-3xl p-5 shadow-card space-y-4"
            >
              <h3 className="font-display text-2xl font-bold text-tealDeep">
                General Settings &amp; UPI
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-tealDeep">
                    Brand Name
                  </label>
                  <input
                    value={genForm.brandName}
                    onChange={(e) =>
                      setGenForm({ ...genForm, brandName: e.target.value })
                    }
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tealDeep">
                    Direct Dialer &amp; WhatsApp
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    value={genForm.whatsappNumber}
                    onChange={(e) =>
                      setGenForm({ ...genForm, whatsappNumber: e.target.value })
                    }
                    placeholder="e.g. 9059085972 or 919059085972"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                  <p className="text-[10px] text-muted mt-1">
                    Updates Call button, WhatsApp footer, and order receipts live on every device.
                  </p>
                </div>
                <div>
                  <label className="text-xs font-bold text-tealDeep">
                    Delivery Charge (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={genForm.deliveryCharge}
                    onChange={(e) =>
                      setGenForm({
                        ...genForm,
                        deliveryCharge: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tealDeep">
                    Free Delivery Above (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={genForm.freeDeliveryThreshold}
                    onChange={(e) =>
                      setGenForm({
                        ...genForm,
                        freeDeliveryThreshold: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                  <p className="text-[10px] text-muted mt-1">
                    Orders at or above this amount get FREE delivery. Set 0 to always charge delivery.
                  </p>
                </div>
                <div>
                  <label className="text-xs font-bold text-tealDeep">
                    Footer Copyright
                  </label>
                  <input
                    value={genForm.footerText}
                    onChange={(e) =>
                      setGenForm({ ...genForm, footerText: e.target.value })
                    }
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-tealDeep">
                  Brand Tagline
                </label>
                <input
                  value={genForm.tagline}
                  onChange={(e) =>
                    setGenForm({ ...genForm, tagline: e.target.value })
                  }
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
              </div>

              <div className="p-4 rounded-2xl bg-canvas space-y-2.5 border border-amber-900/10">
                <h4 className="font-bold text-sm text-tealDeep">
                  Social Links
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    value={genForm.facebook}
                    onChange={(e) =>
                      setGenForm({ ...genForm, facebook: e.target.value })
                    }
                    placeholder="Facebook URL"
                    className="px-3 py-2 rounded-xl bg-white border border-amber-900/15 text-xs"
                  />
                  <input
                    value={genForm.instagram}
                    onChange={(e) =>
                      setGenForm({ ...genForm, instagram: e.target.value })
                    }
                    placeholder="Instagram URL"
                    className="px-3 py-2 rounded-xl bg-white border border-amber-900/15 text-xs"
                  />
                  <input
                    value={genForm.youtube}
                    onChange={(e) =>
                      setGenForm({ ...genForm, youtube: e.target.value })
                    }
                    placeholder="YouTube URL"
                    className="px-3 py-2 rounded-xl bg-white border border-amber-900/15 text-xs"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-canvas flex flex-wrap items-center gap-4">
                <img
                  src={genForm.logo || DEFAULT_LOGO_SVG}
                  alt="Logo preview"
                  className="w-16 h-16 rounded-xl object-contain bg-white border p-1"
                />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-tealDeep">
                    Logo Upload (auto-compressed under ~18 KB)
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleCompressUpload(e.target.files?.[0], 'logo', (d) =>
                        setGenForm((p) => ({ ...p, logo: d }))
                      )
                    }
                    className="text-xs"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-canvas space-y-3 border border-tealDeep/15">
                <h4 className="font-bold text-sm text-tealDeep">
                  UPI Payment Setup
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={genForm.upiOwnerName}
                    onChange={(e) =>
                      setGenForm({ ...genForm, upiOwnerName: e.target.value })
                    }
                    placeholder="Payee Name"
                    className="px-3.5 py-2 rounded-xl bg-white border border-amber-900/15 text-sm"
                  />
                  <input
                    value={genForm.upiId}
                    onChange={(e) =>
                      setGenForm({ ...genForm, upiId: e.target.value })
                    }
                    placeholder="UPI ID (e.g. name@upi)"
                    className="px-3.5 py-2 rounded-xl bg-white border border-amber-900/15 text-sm"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <img
                    src={
                      !genForm.upiQrImage ||
                      genForm.upiQrImage === DEFAULT_UPI_QR_SVG
                        ? DEFAULT_UPI_QR_IMAGE
                        : genForm.upiQrImage
                    }
                    alt="UPI QR preview"
                    className="w-24 h-24 rounded-xl object-contain bg-white border p-1"
                  />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-tealDeep">
                      UPI QR Image (auto-compressed under ~30 KB)
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleCompressUpload(e.target.files?.[0], 'upi', (d) =>
                          setGenForm((p) => ({ ...p, upiQrImage: d }))
                        )
                      }
                      className="text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-sage/10 space-y-3 border border-sage/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-tealDeep flex items-center gap-1.5">
                    <Store className="w-4 h-4 text-sage" />
                    Store PickUp Settings (Fresh Veggies Only)
                  </h4>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-tealDeep cursor-pointer">
                    <input
                      type="checkbox"
                      checked={genForm.pickupEnabled}
                      onChange={(e) =>
                        setGenForm({ ...genForm, pickupEnabled: e.target.checked })
                      }
                      className="accent-sage w-4 h-4"
                    />
                    Enable PickUp
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-tealDeep">
                      Store Name
                    </label>
                    <input
                      value={genForm.pickupStoreName}
                      onChange={(e) =>
                        setGenForm({ ...genForm, pickupStoreName: e.target.value })
                      }
                      placeholder="e.g. AwrShop Fresh Hub"
                      className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-amber-900/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-tealDeep">
                      PickUp Timings / Hours
                    </label>
                    <input
                      value={genForm.pickupHours}
                      onChange={(e) =>
                        setGenForm({ ...genForm, pickupHours: e.target.value })
                      }
                      placeholder="e.g. 9:00 AM – 8:00 PM (Daily)"
                      className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-amber-900/15 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-tealDeep">
                    Store PickUp Address / Location
                  </label>
                  <textarea
                    rows={2}
                    value={genForm.pickupAddress}
                    onChange={(e) =>
                      setGenForm({ ...genForm, pickupAddress: e.target.value })
                    }
                    placeholder="Enter exact shop/landmark address for customers picking up Fresh Veggies"
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-amber-900/15 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-tealDeep">
                    Google Maps Link (optional)
                  </label>
                  <input
                    value={genForm.pickupMapUrl}
                    onChange={(e) =>
                      setGenForm({ ...genForm, pickupMapUrl: e.target.value })
                    }
                    placeholder="https://maps.google.com/?q=..."
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-amber-900/15 text-sm"
                  />
                </div>
                <p className="text-[10px] text-muted">
                  Customers see ONLY this store location when picking up Fresh Veggies orders (₹0 delivery fee).
                </p>
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl btn-primary text-white text-sm font-semibold cursor-pointer"
              >
                Save Settings
              </button>
            </form>
          )}

          {/* Tab 2: Banners */}
          {tab === 'banners' && (
            <div className="max-w-3xl space-y-5">
              <form
                onSubmit={saveBanner}
                className="bg-white rounded-3xl p-5 shadow-card space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold text-tealDeep">
                    {editingHeroId ? 'Edit Hero Banner' : 'Add Hero Banner'}
                  </h3>
                  {editingHeroId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHeroId(null);
                        setHeroLink('');
                        setHeroImage('');
                      }}
                      className="text-xs text-muted underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <input
                  value={heroLink}
                  onChange={(e) => setHeroLink(e.target.value)}
                  placeholder="Optional click redirect URL (https://...)"
                  className="w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
                <input
                  value={heroImage}
                  onChange={(e) => setHeroImage(e.target.value)}
                  placeholder="Image URL (or upload below — compressed to ~68 KB)"
                  className="w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleCompressUpload(e.target.files?.[0], 'banner', setHeroImage)
                    }
                    className="text-xs"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                  >
                    {editingHeroId ? 'Update Banner' : 'Add Slide'}
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {heroSlides.map((h, idx) => (
                  <div
                    key={h.id}
                    className="bg-white rounded-2xl p-3 shadow-card flex items-center gap-3"
                  >
                    <img
                      src={h.image}
                      alt={`Banner ${idx + 1}`}
                      className="w-24 h-14 rounded-xl object-cover bg-canvas shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-xs text-tealDeep">
                        Banner {idx + 1}
                      </h4>
                      <p className="text-[11px] text-muted truncate">
                        {h.linkUrl || 'No redirect URL'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveBanner(h.id, -1)}
                        className="p-1.5 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBanner(h.id, 1)}
                        className="p-1.5 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHeroId(h.id);
                          setHeroLink(h.linkUrl || '');
                          setHeroImage(h.image || '');
                        }}
                        className="p-1.5 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                        aria-label="Edit banner"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            itemType: 'Banner',
                            label: `Banner ${idx + 1}`,
                            step: 1,
                            action: async () => {
                              await idbDelete('heroSlides', h.id);
                              await onReload();
                              await runCloudTask(
                                () => deleteCloudHeroSlide(h.id),
                                'Banner removed & synced live'
                              );
                            },
                          })
                        }
                        className="p-1.5 text-terracotta hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label="Delete banner"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 3: Categories */}
          {tab === 'categories' && (
            <div className="max-w-3xl space-y-5">
              <form
                onSubmit={saveCategory}
                className="bg-white rounded-3xl p-5 shadow-card space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold text-tealDeep">
                    {editingCatId ? 'Edit Category' : 'Add Category'}
                  </h3>
                  {editingCatId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(null);
                        setCatName('');
                        setCatImage('');
                        setCatComingSoon(false);
                      }}
                      className="text-xs text-muted underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Category Name"
                  className="w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
                <input
                  value={catImage}
                  onChange={(e) => setCatImage(e.target.value)}
                  placeholder="Image URL (or upload below — compressed under ~25 KB)"
                  className="w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
                <label className="flex items-center gap-2 text-xs font-semibold text-tealDeep bg-canvas px-3.5 py-2.5 rounded-xl border border-amber-900/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catComingSoon}
                    onChange={(e) => setCatComingSoon(e.target.checked)}
                    className="accent-terracotta w-4 h-4"
                  />
                  Mark as &ldquo;Coming Soon&rdquo; (hides product slider on homepage &amp; shows popup)
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleCompressUpload(e.target.files?.[0], 'category', setCatImage)
                    }
                    className="text-xs"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                  >
                    {editingCatId ? 'Update Category' : 'Add Category'}
                  </button>
                </div>
              </form>

              <form
                onSubmit={addSubcategory}
                className="bg-white rounded-3xl p-5 shadow-card space-y-3"
              >
                <h3 className="font-display text-lg font-bold text-tealDeep">
                  Add Sub-Category
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    required
                    value={subParentCat}
                    onChange={(e) => setSubParentCat(e.target.value)}
                    className="px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="New Sub-category Name"
                    className="px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl btn-accent text-white text-xs font-semibold cursor-pointer"
                >
                  Add Sub-Category
                </button>
              </form>

              <div className="space-y-3">
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl p-3.5 shadow-card space-y-2"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={c.image}
                        alt={c.name}
                        className="w-12 h-12 rounded-xl object-cover bg-canvas shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-tealDeep truncate">
                            {c.name}
                          </h4>
                          {c.comingSoon && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                              Coming Soon
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted">
                          {c.subcategories.length} sub-categories
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveCategory(c.id, -1)}
                          className="p-1.5 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                          aria-label="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCategory(c.id, 1)}
                          className="p-1.5 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                          aria-label="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(c.id);
                            setCatName(c.name);
                            setCatImage(c.image);
                            setCatComingSoon(Boolean(c.comingSoon));
                          }}
                          className="p-1.5 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                          aria-label="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              itemType: 'Category',
                              label: c.name,
                              step: 1,
                              action: async () => {
                                await idbDelete('categories', c.id);
                                await onReload();
                                await runCloudTask(
                                  () => deleteCloudCategory(c.id),
                                  'Category deleted & synced live'
                                );
                              },
                            })
                          }
                          className="p-1.5 text-terracotta hover:bg-red-50 rounded-lg cursor-pointer"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {c.subcategories.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-amber-900/5">
                        {c.subcategories.map((sub, si) => (
                          <span
                            key={sub + si}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-canvas text-[11px] font-semibold text-tealDeep"
                          >
                            {sub}
                            <button
                              type="button"
                              onClick={() => moveSub(c, si, -1)}
                              className="hover:text-terracotta cursor-pointer"
                              aria-label="Move left"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSub(c, si, 1)}
                              className="hover:text-terracotta cursor-pointer"
                              aria-label="Move right"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  itemType: 'Sub-category',
                                  label: `${sub} (from ${c.name})`,
                                  step: 1,
                                  action: () => deleteSub(c, si),
                                })
                              }
                              className="text-terracotta cursor-pointer"
                              aria-label="Remove"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 4: Products */}
          {tab === 'products' && (
            <div className="max-w-4xl space-y-5">
              <form
                onSubmit={saveProduct}
                className="bg-white rounded-3xl p-5 shadow-card space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold text-tealDeep">
                    {editingProdId ? 'Edit Product' : 'Add Product'}
                  </h3>
                  {editingProdId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProdId(null);
                        setPrdTitle('');
                        setPrdPrice('');
                        setPrdOrig('');
                        setPrdDesc('');
                        setPrdImgs(['', '', '']);
                      }}
                      className="text-xs text-muted underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={prdTitle}
                    onChange={(e) => setPrdTitle(e.target.value)}
                    placeholder="Product Name"
                    className="px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                  <select
                    value={prdCat}
                    onChange={(e) => {
                      setPrdCat(e.target.value);
                      setPrdSub('');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={prdSub}
                    onChange={(e) => setPrdSub(e.target.value)}
                    className="px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  >
                    <option value="">Select Sub-category</option>
                    {selectedCatSubs.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                  <input
                    value={prdQty}
                    onChange={(e) => setPrdQty(e.target.value)}
                    placeholder="Quantity (e.g. 250 g, 1 piece)"
                    className="px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      required
                      value={prdPrice}
                      onChange={(e) => setPrdPrice(e.target.value)}
                      placeholder="Price ₹"
                      className="px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                    />
                    <input
                      type="number"
                      value={prdOrig}
                      onChange={(e) => setPrdOrig(e.target.value)}
                      placeholder="MRP ₹"
                      className="px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                    />
                  </div>
                </div>

                <input
                  value={prdDesc}
                  onChange={(e) => setPrdDesc(e.target.value)}
                  placeholder="Short description"
                  className="w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />

                <div className="p-3.5 rounded-2xl bg-canvas space-y-2 border border-amber-900/10">
                  <p className="text-xs font-bold text-tealDeep">
                    Product Photos (up to 3 — auto-compressed under ~48 KB each)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="space-y-1.5 bg-white p-2.5 rounded-xl border border-amber-900/10"
                      >
                        <input
                          value={prdImgs[idx]}
                          onChange={(e) => {
                            const next: [string, string, string] = [...prdImgs];
                            next[idx] = e.target.value;
                            setPrdImgs(next);
                          }}
                          placeholder={`Image ${idx + 1} URL`}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-canvas border border-amber-900/15 text-xs"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleCompressUpload(
                              e.target.files?.[0],
                              'product',
                              (d) => {
                                const next: [string, string, string] = [...prdImgs];
                                next[idx] = d;
                                setPrdImgs(next);
                              }
                            )
                          }
                          className="text-[10px] w-full"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                  >
                    {editingProdId ? 'Update Product' : 'Add Product'}
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white rounded-2xl p-3 shadow-card flex items-center gap-3"
                  >
                    <img
                      src={p.image}
                      alt={p.title}
                      className="w-14 h-14 rounded-xl object-cover bg-canvas shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-sm text-ink truncate">
                        {p.title}
                      </h4>
                      <p className="text-xs text-tealDeep font-semibold tabular-nums">
                        {formatCurrency(p.price)}
                        {p.quantity && (
                          <span className="text-muted font-normal">
                            {' '}
                            · {p.quantity}
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onShareProduct(p)}
                      className="p-2 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                      aria-label="Share product"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditProduct(p)}
                      className="p-2 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                      aria-label="Edit product"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          itemType: 'Product',
                          label: p.title,
                          step: 1,
                          action: async () => {
                            await idbDelete('products', p.id);
                            await onReload();
                            await runCloudTask(
                              () => deleteCloudProduct(p.id),
                              'Product deleted & synced live'
                            );
                          },
                        })
                      }
                      className="p-2 text-terracotta hover:bg-red-50 rounded-lg cursor-pointer"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 5: Reviews */}
          {tab === 'reviews' && (
            <div className="max-w-3xl space-y-4">
              <h3 className="font-display text-2xl font-bold text-tealDeep">
                Customer Reviews ({allReviews.length})
              </h3>
              {allReviews.map((r) => (
                <div
                  key={r.id}
                  className="bg-white rounded-2xl p-4 shadow-card space-y-2.5 border border-amber-900/10"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="font-bold text-sm text-tealDeep">
                        {r.name}
                      </span>{' '}
                      <span className="text-saffron">{'★'.repeat(r.rating)}</span>{' '}
                      <span className="text-muted">· {r.status}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {r.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const updated: Review = { ...r, status: 'approved' };
                            await idbPut('reviews', updated);
                            await onReload();
                            await runCloudTask(
                              () => saveCloudReview(updated),
                              'Review approved & synced live'
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-sage text-white text-xs font-semibold cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRevId(r.id);
                          setEditRevText(r.comment);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-canvas text-tealDeep text-xs font-semibold border border-amber-900/15 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyRevId(r.id);
                          setReplyRevText(r.reply || '');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-tealDeep text-white text-xs font-semibold cursor-pointer"
                      >
                        Reply
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({
                            itemType: 'Review',
                            label: `review by ${r.name}`,
                            step: 1,
                            action: async () => {
                              await idbDelete('reviews', r.id);
                              await onReload();
                              await runCloudTask(
                                () => deleteCloudReview(r.id),
                                'Review deleted & synced live'
                              );
                            },
                          })
                        }
                        className="p-1.5 text-terracotta hover:bg-red-50 rounded-lg cursor-pointer"
                        aria-label="Delete review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-ink/85">{r.comment}</p>
                  {editingRevId === r.id && (
                    <div className="flex gap-2">
                      <input
                        value={editRevText}
                        onChange={(e) => setEditRevText(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-canvas border border-amber-900/15 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const updated: Review = { ...r, comment: editRevText };
                          await idbPut('reviews', updated);
                          setEditingRevId(null);
                          await onReload();
                          await runCloudTask(
                            () => saveCloudReview(updated),
                            'Review updated & synced live'
                          );
                        }}
                        className="px-3 py-1.5 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  )}
                  {replyRevId === r.id && (
                    <div className="flex gap-2">
                      <input
                        value={replyRevText}
                        onChange={(e) => setReplyRevText(e.target.value)}
                        placeholder="Write reply..."
                        className="flex-1 px-3 py-1.5 rounded-xl bg-canvas border border-amber-900/15 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const updated: Review = { ...r, reply: replyRevText };
                          await idbPut('reviews', updated);
                          setReplyRevId(null);
                          await onReload();
                          await runCloudTask(
                            () => saveCloudReview(updated),
                            'Reply saved & synced live'
                          );
                        }}
                        className="px-3 py-1.5 rounded-xl btn-accent text-white text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  )}
                  {r.reply && (
                    <p className="text-[11px] text-tealDeep bg-canvas px-3 py-1.5 rounded-xl">
                      <strong>Reply:</strong> {r.reply}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Tab 6: Orders */}
          {tab === 'orders' && (() => {
            const isClosedStatus = (st: Order['status']) =>
              st === 'Delivered' || st === 'Cancelled';
            const openOrders = orders.filter((o) => !isClosedStatus(o.status));
            const closedOrders = orders.filter((o) => isClosedStatus(o.status));
            const baseList = showClosedOrders ? closedOrders : openOrders;

            const nameQ = orderSearch.trim().toLowerCase();
            const minAmt = orderMinAmount.trim() !== '' ? Number(orderMinAmount) : null;
            const maxAmt = orderMaxAmount.trim() !== '' ? Number(orderMaxAmount) : null;
            const hasActiveFilters = Boolean(
              nameQ || orderFilterDate || orderFilterMonth || minAmt !== null || maxAmt !== null
            );

            const filteredOrders = baseList.filter((o) => {
              const isoDate = String(o.createdAt || '').split('T')[0];
              const isoMonth = isoDate.slice(0, 7);
              if (nameQ) {
                const hay = `${o.customerName || ''} ${o.mobile || ''} ${o.id || ''} ${o.paymentMethod || ''}`.toLowerCase();
                if (!hay.includes(nameQ)) return false;
              }
              if (orderFilterDate && isoDate !== orderFilterDate) return false;
              if (orderFilterMonth && isoMonth !== orderFilterMonth) return false;
              if (minAmt !== null && !Number.isNaN(minAmt) && Number(o.total) < minAmt) return false;
              if (maxAmt !== null && !Number.isNaN(maxAmt) && Number(o.total) > maxAmt) return false;
              return true;
            });

            const filteredIds = filteredOrders.map((o) => o.id);
            const allFilteredSelected =
              filteredIds.length > 0 &&
              filteredIds.every((id) => selectedOrderIds.includes(id));
            const toggleSelectAllFiltered = () => {
              if (allFilteredSelected) {
                setSelectedOrderIds((prev) =>
                  prev.filter((id) => !filteredIds.includes(id))
                );
              } else {
                setSelectedOrderIds((prev) =>
                  Array.from(new Set([...prev, ...filteredIds]))
                );
              }
            };
            const toggleOrderSelect = (id: string) => {
              setSelectedOrderIds((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
              );
            };
            const selectedValidIds = selectedOrderIds.filter((id) =>
              orders.some((o) => o.id === id)
            );

            return (
            <div className="max-w-4xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-2xl font-bold text-tealDeep">
                  {showClosedOrders
                    ? `Closed Orders (${filteredOrders.length})`
                    : `Active Orders (${filteredOrders.length})`}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowClosedOrders(false);
                      setSelectedOrderIds([]);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      !showClosedOrders
                        ? 'bg-tealDeep text-white border-tealDeep shadow-sm'
                        : 'bg-white text-tealDeep border-amber-900/15 hover:bg-canvas'
                    }`}
                  >
                    Active ({openOrders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowClosedOrders(true);
                      setSelectedOrderIds([]);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      showClosedOrders
                        ? 'bg-tealDeep text-white border-tealDeep shadow-sm'
                        : 'bg-white text-tealDeep border-amber-900/15 hover:bg-canvas'
                    }`}
                  >
                    Closed Orders ({closedOrders.length})
                  </button>
                </div>
              </div>

              {/* Bulk Actions Bar */}
              {orders.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl px-3.5 py-2.5 shadow-card border border-amber-900/10">
                  <button
                    type="button"
                    onClick={toggleSelectAllFiltered}
                    disabled={filteredIds.length === 0}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-tealDeep hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {allFilteredSelected ? (
                      <CheckSquare className="w-4 h-4 text-tealDeep" />
                    ) : (
                      <Square className="w-4 h-4 text-muted" />
                    )}
                    {allFilteredSelected
                      ? 'Unselect All'
                      : `Select All (${filteredIds.length})`}
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={selectedValidIds.length === 0}
                      onClick={() =>
                        setConfirmDelete({
                          itemType: `${selectedValidIds.length} Selected Order${selectedValidIds.length === 1 ? '' : 's'}`,
                          label: `${selectedValidIds.length} selected order${selectedValidIds.length === 1 ? '' : 's'}`,
                          step: 1,
                          action: async () => {
                            for (const id of selectedValidIds) {
                              await idbDelete('orders', id);
                            }
                            setSelectedOrderIds([]);
                            await onReload();
                            await runCloudTask(
                              () => deleteCloudOrdersBulk(selectedValidIds),
                              `Deleted ${selectedValidIds.length} order${selectedValidIds.length === 1 ? '' : 's'}`
                            );
                          },
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Selected ({selectedValidIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const allIds = orders.map((o) => o.id);
                        setConfirmDelete({
                          itemType: 'ALL Orders',
                          label: `all ${allIds.length} orders`,
                          step: 1,
                          action: async () => {
                            await idbClear('orders');
                            setSelectedOrderIds([]);
                            await onReload();
                            await runCloudTask(
                              () => deleteCloudOrdersBulk(allIds),
                              'All orders cleared'
                            );
                          },
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear All ({orders.length})
                    </button>
                  </div>
                </div>
              )}

              {/* Filter Bar: Name, Date, Month, Amount */}
              <div className="bg-white rounded-2xl p-3.5 shadow-card border border-amber-900/10 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Name, phone or #ID"
                    className="px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                  />
                  <input
                    type="date"
                    value={orderFilterDate}
                    onChange={(e) => {
                      setOrderFilterDate(e.target.value);
                      if (e.target.value) setOrderFilterMonth('');
                    }}
                    aria-label="Filter by date"
                    className="px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                  />
                  <input
                    type="month"
                    value={orderFilterMonth}
                    onChange={(e) => {
                      setOrderFilterMonth(e.target.value);
                      if (e.target.value) setOrderFilterDate('');
                    }}
                    aria-label="Filter by month"
                    className="px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                  />
                  <input
                    type="number"
                    min={0}
                    value={orderMinAmount}
                    onChange={(e) => setOrderMinAmount(e.target.value)}
                    placeholder="Min ₹ amount"
                    className="px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                  />
                  <input
                    type="number"
                    min={0}
                    value={orderMaxAmount}
                    onChange={(e) => setOrderMaxAmount(e.target.value)}
                    placeholder="Max ₹ amount"
                    className="px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                  />
                </div>
                {hasActiveFilters && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted">
                      Showing {filteredOrders.length} of {baseList.length}{' '}
                      {showClosedOrders ? 'closed' : 'active'} orders
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderSearch('');
                        setOrderFilterDate('');
                        setOrderFilterMonth('');
                        setOrderMinAmount('');
                        setOrderMaxAmount('');
                      }}
                      className="font-semibold text-terracotta hover:underline cursor-pointer"
                    >
                      Clear filters
                    </button>
                  </div>
                )}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-muted text-sm shadow-card">
                  {hasActiveFilters
                    ? 'No orders match your selected filters.'
                    : showClosedOrders
                    ? 'No delivered or cancelled orders yet.'
                    : 'All active orders are completed! Click Closed Orders to view delivered & cancelled orders.'}
                </div>
              ) : (
                filteredOrders.map((o) => {
                  const isOpen = expandedOrderId === o.id;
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
                  const isSelected = selectedOrderIds.includes(o.id);
                  return (
                    <div
                      key={o.id}
                      className={`bg-white rounded-2xl shadow-card border overflow-hidden ${
                        isSelected ? 'border-tealDeep ring-1 ring-tealDeep/30' : 'border-amber-900/10'
                      }`}
                    >
                      <div className="p-4 flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleOrderSelect(o.id)}
                          aria-label={`Select order ${o.id}`}
                          className="w-4 h-4 accent-tealDeep shrink-0 cursor-pointer"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedOrderId((prev) =>
                              prev === o.id ? null : o.id
                            )
                          }
                          className="flex-1 min-w-[200px] text-left cursor-pointer space-y-1"
                          aria-expanded={isOpen}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm text-tealDeep">
                              #{o.id}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${typeBadge.cls}`}
                            >
                              {typeBadge.label}
                            </span>
                            {o.deliveryMode === 'pickup' && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-sage/10 text-sage border-sage/30">
                                Store PickUp
                              </span>
                            )}
                            <span className="text-xs text-muted">
                              {o.customerName || 'Customer'}
                              {o.mobile ? ` · ${o.mobile}` : ''}
                            </span>
                          </div>
                          <p className="text-xs text-ink/80 tabular-nums flex flex-wrap items-center gap-2">
                            <span>
                              Total: <strong>{formatCurrency(o.total)}</strong> ·{' '}
                              {o.paymentMethod} · {itemsList.length} item
                              {itemsList.length === 1 ? '' : 's'}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-tealDeep">
                              {isOpen ? 'Hide items' : 'View items'}
                              {isOpen ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </span>
                          </p>
                        </button>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={o.status}
                            onChange={async (e) => {
                              const nextStatus = e.target.value as Order['status'];
                              await idbPut('orders', {
                                ...o,
                                status: nextStatus,
                              });
                              await onReload();
                              try {
                                await updateCloudOrderStatus(o.id, nextStatus);
                              } catch {
                                // Local-only order not present in cloud
                              }
                              onToast(`Order #${o.id} set to ${nextStatus}`, 'success');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-canvas border border-amber-900/15 text-xs font-semibold"
                          >
                            {['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'].map(
                              (st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              )
                            )}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                itemType: 'Order',
                                label: `#${o.id} (${o.customerName || 'Customer'})`,
                                step: 1,
                                action: async () => {
                                  await idbDelete('orders', o.id);
                                  setSelectedOrderIds((prev) =>
                                    prev.filter((id) => id !== o.id)
                                  );
                                  await onReload();
                                  await runCloudTask(
                                    () => deleteCloudOrder(o.id),
                                    `Order #${o.id} deleted`
                                  );
                                },
                              })
                            }
                            aria-label={`Delete order ${o.id}`}
                            className="p-1.5 text-terracotta hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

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
                                  <strong className="text-tealDeep">Delivery Address:</strong>{' '}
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
                })
              )}
            </div>
            );
          })()}

          {/* Tab 6b: Users & Bordered Excel Export */}
          {tab === 'users' && (() => {
            const digits = (v?: string) => String(v || '').replace(/\D/g, '');
            const orderCountByMobile = new Map<string, number>();
            const latestAddrByMobile = new Map<string, string>();
            const latestNameByMobile = new Map<string, string>();
            const earliestDateByMobile = new Map<string, string>();
            const sortedOrders = [...orders].sort(
              (a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
            for (const o of sortedOrders) {
              const key = digits(o.userMobile || o.mobile);
              if (!key) continue;
              orderCountByMobile.set(key, (orderCountByMobile.get(key) || 0) + 1);
              if (!latestNameByMobile.has(key) && o.customerName) {
                latestNameByMobile.set(key, o.customerName);
              }
              if (
                !latestAddrByMobile.has(key) &&
                o.deliveryMode !== 'pickup' &&
                o.address &&
                !o.address.startsWith('Store PickUp')
              ) {
                latestAddrByMobile.set(key, o.address);
              }
              if (o.createdAt) {
                const prev = earliestDateByMobile.get(key);
                if (!prev || new Date(o.createdAt).getTime() < new Date(prev).getTime()) {
                  earliestDateByMobile.set(key, o.createdAt);
                }
              }
            }

            const seenMobiles = new Set<string>();
            const mergedUsers: Array<{
              id: string;
              name: string;
              mobile: string;
              address: string;
              createdAt?: string;
              isOrderOnly: boolean;
            }> = users.map((u) => {
              const mKey = digits(u.mobile || u.id);
              if (mKey) seenMobiles.add(mKey);
              return {
                id: u.id,
                name: u.name || latestNameByMobile.get(mKey) || 'Customer',
                mobile: u.mobile || u.id,
                address: (u.address || '').trim() || latestAddrByMobile.get(mKey) || '—',
                createdAt: u.createdAt || earliestDateByMobile.get(mKey),
                isOrderOnly: false,
              };
            });
            for (const [mKey] of orderCountByMobile.entries()) {
              if (!seenMobiles.has(mKey)) {
                seenMobiles.add(mKey);
                mergedUsers.push({
                  id: `order-${mKey}`,
                  name: latestNameByMobile.get(mKey) || 'Customer',
                  mobile: mKey,
                  address: latestAddrByMobile.get(mKey) || '—',
                  createdAt: earliestDateByMobile.get(mKey),
                  isOrderOnly: true,
                });
              }
            }

            const rows = mergedUsers.map((u, idx) => {
              const mKey = digits(u.mobile || u.id);
              return {
                sno: idx + 1,
                id: u.id,
                name: u.name,
                mobile: u.mobile,
                passwordStatus: 'Protected (Encrypted)',
                address: u.address,
                orderCount: orderCountByMobile.get(mKey) || 0,
                joined: u.createdAt ? u.createdAt.split('T')[0] : '—',
                isOrderOnly: u.isOrderOnly,
              };
            });

            const escapeHtml = (raw: string) =>
              String(raw ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
            const safeExcelCell = (raw: string) => {
              const str = String(raw ?? '');
              const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
              return escapeHtml(neutralized);
            };

            const handleDownloadExcel = () => {
              if (!rows.length) {
                onToast('No registered users to export yet', 'info');
                return;
              }
              const tableRows = rows
                .map(
                  (r) => `
                  <tr>
                    <td style="border:1px solid #334155;padding:7px 10px;text-align:center;">${r.sno}</td>
                    <td style="border:1px solid #334155;padding:7px 10px;font-weight:bold;">${safeExcelCell(r.name)}</td>
                    <td style="border:1px solid #334155;padding:7px 10px;mso-number-format:'\\@';">${safeExcelCell(r.mobile)}</td>
                    <td style="border:1px solid #334155;padding:7px 10px;color:#475569;">${safeExcelCell(r.passwordStatus)}</td>
                    <td style="border:1px solid #334155;padding:7px 10px;">${safeExcelCell(r.address)}</td>
                    <td style="border:1px solid #334155;padding:7px 10px;text-align:center;">${r.orderCount}</td>
                    <td style="border:1px solid #334155;padding:7px 10px;text-align:center;">${safeExcelCell(r.joined)}</td>
                  </tr>`
                )
                .join('');
              const html = `
                <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
                  <head>
                    <meta charset="utf-8" />
                    <style>
                      table { border-collapse: collapse; font-family: Calibri, Arial, sans-serif; font-size: 11pt; }
                      th { background: #0F4C5C; color: #FFFFFF; border: 1px solid #1E293B; padding: 9px 12px; font-weight: bold; text-align: left; }
                      td { border: 1px solid #334155; padding: 7px 10px; vertical-align: top; }
                    </style>
                  </head>
                  <body>
                    <table>
                      <thead>
                        <tr>
                          <th colspan="7" style="background:#D95D39;color:#FFFFFF;font-size:13pt;text-align:center;border:1px solid #1E293B;">
                            ${safeExcelCell(settings.brandName)} — Customer Accounts Directory
                          </th>
                        </tr>
                        <tr>
                          <th>#</th>
                          <th>Customer Name</th>
                          <th>Mobile Number</th>
                          <th>Password Status</th>
                          <th>Saved Delivery Address</th>
                          <th>Orders</th>
                          <th>Joined Date</th>
                        </tr>
                      </thead>
                      <tbody>${tableRows}</tbody>
                    </table>
                  </body>
                </html>`;
              const blob = new Blob([html], {
                type: 'application/vnd.ms-excel;charset=utf-8;',
              });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `${settings.brandName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'awrshop'}-users-${new Date().toISOString().split('T')[0]}.xls`;
              document.body.appendChild(link);
              link.click();
              link.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
              onToast('Downloaded bordered Excel file (.xls)', 'success');
            };

            return (
              <div className="max-w-5xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-tealDeep">
                      Registered Users ({rows.length})
                    </h3>
                    <p className="text-xs text-muted mt-0.5">
                      Customer passwords are encrypted and never exposed in plain text. Every customer who signs up or orders from any device appears here automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadExcel}
                    className="px-4 py-2.5 rounded-xl bg-sage hover:bg-sage/90 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Download Excel (.xls)
                  </button>
                </div>

                {rows.length === 0 ? (
                  <div className="bg-white rounded-2xl p-8 text-center text-muted text-sm shadow-card">
                    No customer accounts registered yet. New registrations sync here automatically.
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl shadow-card border border-slate-300 overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-tealDeep text-white">
                          <th className="border border-slate-700 px-3 py-2.5 text-center font-bold whitespace-nowrap">
                            #
                          </th>
                          <th className="border border-slate-700 px-3 py-2.5 text-left font-bold whitespace-nowrap">
                            Customer Name
                          </th>
                          <th className="border border-slate-700 px-3 py-2.5 text-left font-bold whitespace-nowrap">
                            Mobile Number
                          </th>
                          <th className="border border-slate-700 px-3 py-2.5 text-left font-bold whitespace-nowrap">
                            Password
                          </th>
                          <th className="border border-slate-700 px-3 py-2.5 text-left font-bold min-w-[200px]">
                            Saved Delivery Address
                          </th>
                          <th className="border border-slate-700 px-3 py-2.5 text-center font-bold whitespace-nowrap">
                            Orders
                          </th>
                          <th className="border border-slate-700 px-3 py-2.5 text-center font-bold whitespace-nowrap">
                            Joined
                          </th>
                          <th className="border border-slate-700 px-3 py-2.5 text-center font-bold whitespace-nowrap">
                            Delete
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.id} className="even:bg-canvas/50 hover:bg-amber-50/60">
                            <td className="border border-slate-300 px-3 py-2 text-center tabular-nums">
                              {r.sno}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 font-bold text-ink whitespace-nowrap">
                              {r.name}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 font-mono text-tealDeep whitespace-nowrap">
                              {r.mobile}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-muted whitespace-nowrap">
                              {r.passwordStatus}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-ink/85 leading-snug">
                              {r.address}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-center font-bold text-tealDeep tabular-nums">
                              {r.orderCount}
                            </td>
                            <td className="border border-slate-300 px-3 py-2 text-center text-muted whitespace-nowrap">
                              {r.joined}
                            </td>
                            <td className="border border-slate-300 px-2 py-2 text-center">
                              {r.isOrderOnly ? (
                                <span
                                  title="Derived from order history"
                                  className="text-[10px] text-muted"
                                >
                                  —
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDelete({
                                      itemType: 'User Account',
                                      label: `${r.name} (${r.mobile})`,
                                      step: 1,
                                      action: async () => {
                                        await idbDelete('users', r.id);
                                        await onReload();
                                        await runCloudTask(
                                          () => deleteCloudUser(r.id),
                                          'User account removed'
                                        );
                                      },
                                    })
                                  }
                                  aria-label={`Delete user ${r.mobile}`}
                                  className="p-1.5 text-terracotta hover:bg-red-50 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Tab 7: Pages */}
          {tab === 'pages' && (
            <form
              onSubmit={savePages}
              className="max-w-3xl bg-white rounded-3xl p-5 shadow-card space-y-4"
            >
              <h3 className="font-display text-2xl font-bold text-tealDeep">
                Store Pages
              </h3>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-tealDeep">About Us</label>
                <textarea
                  rows={4}
                  value={aboutText}
                  onChange={(e) => setAboutText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-tealDeep">
                  Terms &amp; Policies
                </label>
                <textarea
                  rows={5}
                  value={termsText}
                  onChange={(e) => setTermsText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-tealDeep">
                  Contact Us
                </label>
                <textarea
                  rows={4}
                  value={contactText}
                  onChange={(e) => setContactText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl btn-primary text-white text-sm font-semibold cursor-pointer"
              >
                Save Pages
              </button>
            </form>
          )}

          {/* Tab 8: Automatic Live Cloud Sync */}
          {tab === 'cloud' && (
            <div className="max-w-3xl space-y-5">
              <div className="bg-white rounded-3xl p-5 shadow-card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-tealDeep">
                      Automatic Live Cloud Sync
                    </h3>
                    <p className="text-xs text-muted mt-1 leading-relaxed">
                      Every change you save in Admin automatically updates every
                      mobile and desktop right away — no tokens, no keys, and no
                      manual push needed.
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                      cloudQuotaExceeded
                        ? 'bg-amber-50 text-amber-900 border-amber-300'
                        : cloudConnected
                        ? 'bg-sage/10 text-sage border-sage/30'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {cloudQuotaExceeded
                      ? 'Daily read limit reached'
                      : cloudConnected
                      ? 'Live sync active'
                      : 'Connecting...'}
                  </span>
                </div>

                {cloudQuotaExceeded && (
                  <p className="text-xs text-amber-900 bg-amber-50 px-3.5 py-2.5 rounded-xl border border-amber-200 leading-relaxed">
                    Your logo, products, banners, categories, orders, and customer records are still safely stored in the database. Today&apos;s shared free daily read quota has been reached, so fresh cloud reads will resume automatically after the daily reset (midnight PT).
                  </p>
                )}

                {adminEmail && (
                  <p className="text-xs text-tealDeep bg-canvas px-3.5 py-2.5 rounded-xl border border-amber-900/10">
                    Signed in as <strong>{adminEmail}</strong>
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleSyncAllNow}
                    className="px-5 py-2.5 rounded-xl btn-primary text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${cloudBusy ? 'animate-spin' : ''}`} />
                    {cloudBusy ? 'Syncing...' : 'Sync All Items Now'}
                  </button>
                </div>
              </div>

              {/* Manual Export / Import Backup */}
              <div className="bg-white rounded-3xl p-5 shadow-card space-y-3">
                <h4 className="font-display text-lg font-bold text-tealDeep">
                  JSON Backup (Optional)
                </h4>
                <p className="text-xs text-muted">
                  Download a safety copy of your catalog anytime or restore a saved backup.
                </p>
                <div className="flex flex-wrap gap-2.5 items-center">
                  <button
                    type="button"
                    onClick={() => {
                      const kb = downloadSnapshotJson(buildSnapshot());
                      onToast(`Downloaded awrshop-db.json (${kb} KB)`, 'success');
                    }}
                    className="px-4 py-2 rounded-xl btn-primary text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Backup JSON
                  </button>
                  <label className="px-4 py-2 rounded-xl border border-amber-900/15 bg-canvas text-tealDeep text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-amber-50">
                    <Upload className="w-3.5 h-3.5" />
                    Import Backup JSON
                    <input
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => handleImportJson(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              {/* Standalone Website HTML File Download */}
              <div className="bg-white rounded-3xl p-5 shadow-card space-y-3">
                <h4 className="font-display text-lg font-bold text-tealDeep">
                  Download Website HTML File
                </h4>
                <p className="text-xs text-muted leading-relaxed">
                  Download a single, ready-to-open <strong>.html</strong> copy of your store (brand, logo, banners, categories, products, WhatsApp order cart, UPI QR, and approved reviews). Works offline in any browser.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const kb = downloadStorefrontHtml({
                      settings,
                      heroSlides,
                      adBanners,
                      categories,
                      products,
                      reviews: allReviews,
                    });
                    onToast(`Downloaded website HTML file (${kb} KB)`, 'success');
                  }}
                  className="px-4 py-2.5 rounded-xl btn-accent text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Website HTML (.html)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Double Confirmation Delete Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => !deletingBusy && setConfirmDelete(null)}
          />
          <div className="relative w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-amber-900/10 space-y-4 fade-in">
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wide text-terracotta">
                {confirmDelete.step === 1
                  ? 'Confirmation 1 of 2'
                  : 'Final Confirmation (2 of 2)'}
              </p>
              <h4 className="font-display text-xl font-bold text-ink">
                {confirmDelete.step === 1
                  ? `Delete ${confirmDelete.itemType}?`
                  : 'Are you absolutely sure?'}
              </h4>
              <p className="text-xs text-muted leading-relaxed">
                {confirmDelete.step === 1 ? (
                  <>
                    You are about to delete{' '}
                    <strong className="text-ink">{confirmDelete.label}</strong>.
                    Click &ldquo;Yes, Continue&rdquo; to confirm again.
                  </>
                ) : (
                  <>
                    This will permanently delete{' '}
                    <strong className="text-ink">{confirmDelete.label}</strong>{' '}
                    from your live store on every mobile &amp; desktop. This cannot be undone.
                  </>
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setConfirmDelete(null)}
                className="py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-xs font-semibold text-tealDeep hover:bg-amber-50 cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              {confirmDelete.step === 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmDelete((prev) =>
                      prev ? { ...prev, step: 2 } : null
                    )
                  }
                  className="py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  Yes, Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={deletingBusy}
                  onClick={async () => {
                    setDeletingBusy(true);
                    try {
                      await confirmDelete.action();
                    } finally {
                      setDeletingBusy(false);
                      setConfirmDelete(null);
                    }
                  }}
                  className="py-2.5 rounded-xl bg-terracotta hover:bg-terracotta/90 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {deletingBusy ? 'Deleting...' : 'Confirm Delete'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
