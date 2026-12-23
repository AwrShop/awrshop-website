import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  CloudUpload,
  Download,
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
  Star,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AdminTab,
  AwrShopSnapshot,
  Category,
  GitHubConfig,
  HeroSlide,
  Order,
  Product,
  Review,
  SiteSettings,
  StorageReport,
} from '../types';
import { formatBytes, formatCurrency, hashPasswordWithSalt } from '../lib/crypto';
import { COMPRESS_PRESETS, compressImageToKB } from '../lib/imageCompressor';
import {
  downloadSnapshotJson,
  getPublicRawUrl,
  getSavedGitHubToken,
  parseSnapshotFile,
  pullFromGitHubApi,
  pushToGitHubApi,
  saveGitHubToken,
} from '../lib/githubDb';
import { DEFAULT_LOGO_SVG, DEFAULT_UPI_QR_SVG } from '../lib/seedData';
import {
  idbDelete,
  idbGet,
  idbGetAll,
  idbPut,
  idbReplaceAll,
  measureAwrShopStorage,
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
  visitorsToday: number;
  visitorsTotal: number;
  onClose: () => void;
  onLogout: () => void;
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
  visitorsToday,
  visitorsTotal,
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
    deliveryCharge: settings.deliveryCharge,
    footerText: settings.footerText,
    tagline: settings.tagline,
    facebook: settings.socials?.facebook || '',
    instagram: settings.socials?.instagram || '',
    youtube: settings.socials?.youtube || '',
    upiOwnerName: settings.upiOwnerName,
    upiId: settings.upiId,
    logo: settings.logo,
    upiQrImage: settings.upiQrImage,
    newPassword: '',
  });

  // Hero banner form state
  const [editingHeroId, setEditingHeroId] = useState<string | null>(null);
  const [heroLink, setHeroLink] = useState('');
  const [heroImage, setHeroImage] = useState('');

  // Category form state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catImage, setCatImage] = useState('');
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

  // GitHub cloud sync state
  const [ghConfig, setGhConfig] = useState<GitHubConfig>(
    settings.github || {
      owner: '',
      repo: '',
      branch: 'main',
      filePath: 'data/awrshop-db.json',
      autoLoadPublic: true,
    }
  );
  const [ghToken, setGhToken] = useState(getSavedGitHubToken());
  const [cloudBusy, setCloudBusy] = useState(false);
  const [lastCompressInfo, setLastCompressInfo] = useState('');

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
      deliveryCharge: settings.deliveryCharge,
      footerText: settings.footerText,
      tagline: settings.tagline,
      facebook: settings.socials?.facebook || '',
      instagram: settings.socials?.instagram || '',
      youtube: settings.socials?.youtube || '',
      upiOwnerName: settings.upiOwnerName,
      upiId: settings.upiId,
      logo: settings.logo,
      upiQrImage: settings.upiQrImage,
      newPassword: '',
    });
    setAboutText(settings.pages.about.content);
    setTermsText(settings.pages.terms.content);
    setContactText(settings.pages.contact.content);
    if (settings.github) {
      setGhConfig(settings.github);
    }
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
      github: ghConfig,
    },
    heroSlides,
    adBanners,
    categories,
    products,
    reviews: allReviews,
  });

  const applySnapshot = async (snap: AwrShopSnapshot) => {
    if (snap.settings) {
      await idbPut('settings', {
        ...settings,
        ...snap.settings,
        adminPasswordHash:
          snap.settings.adminPasswordHash || settings.adminPasswordHash,
        id: 'site_settings',
      });
    }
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
    await onReload();
    await refreshStorage();
  };

  // --- Save handlers ---
  const saveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: SiteSettings = {
      ...settings,
      brandName: genForm.brandName.trim() || 'AwrShop',
      deliveryCharge: Number(genForm.deliveryCharge || 0),
      footerText: genForm.footerText.trim(),
      tagline: genForm.tagline.trim(),
      upiOwnerName: genForm.upiOwnerName.trim(),
      upiId: genForm.upiId.trim(),
      logo: genForm.logo,
      upiQrImage: genForm.upiQrImage,
      socials: {
        dialer: 'tel:9059085972',
        facebook: genForm.facebook.trim() || 'https://facebook.com',
        instagram: genForm.instagram.trim() || 'https://instagram.com',
        youtube: genForm.youtube.trim() || 'https://youtube.com',
      },
      adminPasswordHash: genForm.newPassword
        ? await hashPasswordWithSalt(genForm.newPassword)
        : settings.adminPasswordHash,
    };
    await idbPut('settings', updated);
    setGenForm((prev) => ({ ...prev, newPassword: '' }));
    await onReload();
    onToast('Settings saved', 'success');
    await autoPushLatestToGitHub();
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
      title: existing?.title || 'Featured Banner',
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
    onToast(existing ? 'Banner updated' : 'Banner added', 'success');
    await autoPushLatestToGitHub();
  };

  const moveBanner = async (id: string, dir: number) => {
    const list = [...heroSlides];
    const idx = list.findIndex((x) => x.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    for (let i = 0; i < list.length; i++) {
      await idbPut('heroSlides', { ...list[i], order: i });
    }
    await onReload();
    await autoPushLatestToGitHub();
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const existing = categories.find((c) => c.id === editingCatId);
    const cat: Category = {
      id: existing ? existing.id : 'cat-' + Date.now(),
      name: catName.trim(),
      image: catImage.trim() || existing?.image || DEFAULT_LOGO_SVG,
      subcategories: existing ? existing.subcategories : [],
      order: existing ? existing.order ?? 0 : categories.length,
    };
    await idbPut('categories', cat);
    setEditingCatId(null);
    setCatName('');
    setCatImage('');
    await onReload();
    onToast(existing ? 'Category updated' : 'Category added', 'success');
    await autoPushLatestToGitHub();
  };

  const addSubcategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === subParentCat);
    if (!cat || !subName.trim()) return;
    await idbPut('categories', {
      ...cat,
      subcategories: [...cat.subcategories, subName.trim()],
    });
    setSubName('');
    await onReload();
    onToast(`Added "${subName.trim()}" to ${cat.name}`, 'success');
    await autoPushLatestToGitHub();
  };

  const moveCategory = async (id: string, dir: number) => {
    const list = [...categories];
    const idx = list.findIndex((x) => x.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    for (let i = 0; i < list.length; i++) {
      await idbPut('categories', { ...list[i], order: i });
    }
    await onReload();
    await autoPushLatestToGitHub();
  };

  const moveSub = async (cat: Category, idx: number, dir: number) => {
    const next = [...cat.subcategories];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    await idbPut('categories', { ...cat, subcategories: next });
    await onReload();
    await autoPushLatestToGitHub();
  };

  const deleteSub = async (cat: Category, idx: number) => {
    const next = cat.subcategories.filter((_, i) => i !== idx);
    await idbPut('categories', { ...cat, subcategories: next });
    await onReload();
    onToast('Sub-category removed', 'info');
    await autoPushLatestToGitHub();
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
    onToast(existing ? 'Product updated' : 'Product added', 'success');
    await autoPushLatestToGitHub();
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
    await idbPut('settings', {
      ...settings,
      pages: {
        about: { title: 'About Us', content: aboutText },
        terms: { title: 'Terms & Policies', content: termsText },
        contact: { title: 'Contact Us', content: contactText },
      },
    });
    await onReload();
    onToast('Store pages updated', 'success');
    await autoPushLatestToGitHub();
  };

  const autoPushLatestToGitHub = async () => {
    const token = ghToken.trim() || getSavedGitHubToken();
    const cfg = ghConfig.owner && ghConfig.repo ? ghConfig : settings.github;
    if (!token || !cfg?.owner || !cfg?.repo) return;
    try {
      const freshSettings =
        (await idbGet<SiteSettings>('settings', 'site_settings')) || settings;
      const freshHero = (await idbGetAll<HeroSlide>('heroSlides')).sort(
        (a, b) => (a.order ?? 999) - (b.order ?? 999)
      );
      const freshAds = (await idbGetAll<AwrShopSnapshot['adBanners'][number]>('adBanners')).sort(
        (a, b) => (a.order ?? 999) - (b.order ?? 999)
      );
      const freshCats = (await idbGetAll<Category>('categories')).sort(
        (a, b) => (a.order ?? 999) - (b.order ?? 999)
      );
      const freshProds = await idbGetAll<Product>('products');
      const freshReviews = (await idbGetAll<Review>('reviews')).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      const snapshot: AwrShopSnapshot = {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings: {
          ...freshSettings,
          adminPasswordHash: '',
          github: cfg,
        },
        heroSlides: freshHero,
        adBanners: freshAds,
        categories: freshCats,
        products: freshProds,
        reviews: freshReviews,
      };
      await pushToGitHubApi(cfg, token, snapshot);
      onToast('Synced online to GitHub', 'info');
    } catch (err) {
      onToast(
        err instanceof Error
          ? `Saved locally · GitHub sync failed: ${err.message}`
          : 'Saved locally · GitHub sync failed',
        'error'
      );
    }
  };

  const saveGitHubSettings = async () => {
    saveGitHubToken(ghToken);
    await idbPut('settings', { ...settings, github: ghConfig });
    await onReload();
    onToast('GitHub configuration saved', 'success');
  };

  const handleGitHubPush = async () => {
    setCloudBusy(true);
    try {
      saveGitHubToken(ghToken);
      await idbPut('settings', { ...settings, github: ghConfig });
      const snap = buildSnapshot();
      const res = await pushToGitHubApi(ghConfig, ghToken, snap);
      onToast(`Pushed ${res.sizeKB} KB to GitHub database`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'GitHub push failed', 'error');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleGitHubPull = async () => {
    setCloudBusy(true);
    try {
      saveGitHubToken(ghToken);
      const { snapshot } = await pullFromGitHubApi(ghConfig, ghToken);
      await applySnapshot(snapshot);
      onToast('Pulled latest catalog from GitHub', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'GitHub pull failed', 'error');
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
      onToast('Imported awrshop-db.json backup', 'success');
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
              Exact IndexedDB storage &amp; GitHub cloud sync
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
                    value="9059085972"
                    readOnly
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-neutral-100 border border-amber-900/15 text-sm text-muted cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tealDeep">
                    Delivery Charge (₹)
                  </label>
                  <input
                    type="number"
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
                    src={genForm.upiQrImage || DEFAULT_UPI_QR_SVG}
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

              <div>
                <label className="text-xs font-bold text-tealDeep">
                  Change Admin Password (optional)
                </label>
                <input
                  type="password"
                  value={genForm.newPassword}
                  onChange={(e) =>
                    setGenForm({ ...genForm, newPassword: e.target.value })
                  }
                  placeholder="Leave blank to keep current password"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                />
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
                        onClick={async () => {
                          await idbDelete('heroSlides', h.id);
                          await onReload();
                          onToast('Banner removed', 'info');
                          await autoPushLatestToGitHub();
                        }}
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
                        <h4 className="font-bold text-sm text-tealDeep truncate">
                          {c.name}
                        </h4>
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
                          }}
                          className="p-1.5 text-tealDeep hover:bg-canvas rounded-lg cursor-pointer"
                          aria-label="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await idbDelete('categories', c.id);
                            await onReload();
                            onToast('Category deleted', 'info');
                            await autoPushLatestToGitHub();
                          }}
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
                              onClick={() => deleteSub(c, si)}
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
                      onClick={async () => {
                        await idbDelete('products', p.id);
                        await onReload();
                        onToast('Product deleted', 'info');
                        await autoPushLatestToGitHub();
                      }}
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
                            await idbPut('reviews', { ...r, status: 'approved' });
                            await onReload();
                            onToast('Review approved', 'success');
                            await autoPushLatestToGitHub();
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
                        onClick={async () => {
                          await idbDelete('reviews', r.id);
                          await onReload();
                          onToast('Review deleted', 'info');
                          await autoPushLatestToGitHub();
                        }}
                        className="p-1.5 text-terracotta hover:bg-red-50 rounded-lg cursor-pointer"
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
                          await idbPut('reviews', { ...r, comment: editRevText });
                          setEditingRevId(null);
                          await onReload();
                          onToast('Review updated', 'success');
                          await autoPushLatestToGitHub();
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
                          await idbPut('reviews', { ...r, reply: replyRevText });
                          setReplyRevId(null);
                          await onReload();
                          onToast('Reply saved', 'success');
                          await autoPushLatestToGitHub();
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
          {tab === 'orders' && (
            <div className="max-w-4xl space-y-4">
              <h3 className="font-display text-2xl font-bold text-tealDeep">
                Customer Orders ({orders.length})
              </h3>
              {orders.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-muted text-sm shadow-card">
                  No orders yet.
                </div>
              ) : (
                orders.map((o) => (
                  <div
                    key={o.id}
                    className="bg-white rounded-2xl p-4 shadow-card space-y-2 border border-amber-900/10"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-sm text-tealDeep">
                          #{o.id}
                        </span>{' '}
                        <span className="text-xs text-muted">
                          {o.customerName || 'Guest'}
                          {o.mobile ? ` · ${o.mobile}` : ''}
                        </span>
                      </div>
                      <select
                        value={o.status}
                        onChange={async (e) => {
                          await idbPut('orders', {
                            ...o,
                            status: e.target.value as Order['status'],
                          });
                          await onReload();
                          onToast(`Order #${o.id} set to ${e.target.value}`, 'success');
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
                    </div>
                    <p className="text-xs text-ink/80 tabular-nums">
                      Total: <strong>{formatCurrency(o.total)}</strong> ·{' '}
                      {o.paymentMethod}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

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

          {/* Tab 8: Cloud Sync (Free GitHub JSON Database + Vercel) */}
          {tab === 'cloud' && (
            <div className="max-w-3xl space-y-5">
              <div className="bg-white rounded-3xl p-5 shadow-card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-tealDeep">
                      Cloud Sync (GitHub JSON Database)
                    </h3>
                    <p className="text-xs text-muted mt-1 leading-relaxed">
                      Stores your compressed catalog in GitHub as{' '}
                      <code className="bg-canvas px-1.5 py-0.5 rounded">
                        data/awrshop-db.json
                      </code>{' '}
                      so mobile and desktop always show the same live store.
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                      ghToken.trim() || getSavedGitHubToken()
                        ? 'bg-sage/10 text-sage border-sage/30'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {ghToken.trim() || getSavedGitHubToken()
                      ? 'Auto-sync active on this device'
                      : 'Local-only on this device'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-tealDeep">
                      GitHub Username / Owner
                    </label>
                    <input
                      value={ghConfig.owner}
                      onChange={(e) =>
                        setGhConfig({ ...ghConfig, owner: e.target.value })
                      }
                      placeholder="e.g. yourname"
                      className="mt-1 w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-tealDeep">
                      Repository Name
                    </label>
                    <input
                      value={ghConfig.repo}
                      onChange={(e) =>
                        setGhConfig({ ...ghConfig, repo: e.target.value })
                      }
                      placeholder="e.g. awrshop-store"
                      className="mt-1 w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-tealDeep">
                      Branch
                    </label>
                    <input
                      value={ghConfig.branch}
                      onChange={(e) =>
                        setGhConfig({ ...ghConfig, branch: e.target.value })
                      }
                      placeholder="main"
                      className="mt-1 w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-tealDeep">
                      JSON File Path
                    </label>
                    <input
                      value={ghConfig.filePath}
                      onChange={(e) =>
                        setGhConfig({ ...ghConfig, filePath: e.target.value })
                      }
                      placeholder="data/awrshop-db.json"
                      className="mt-1 w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-tealDeep">
                    GitHub Fine-Grained Token (stored only in this browser)
                  </label>
                  <input
                    type="password"
                    value={ghToken}
                    onChange={(e) => setGhToken(e.target.value)}
                    placeholder="github_pat_... (Contents: Read & Write)"
                    className="mt-1 w-full px-3.5 py-2 rounded-xl bg-canvas border border-amber-900/15 text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ghConfig.autoLoadPublic}
                    onChange={(e) =>
                      setGhConfig({
                        ...ghConfig,
                        autoLoadPublic: e.target.checked,
                      })
                    }
                    className="accent-tealDeep"
                  />
                  Auto-load latest public catalog from GitHub on storefront visit
                </label>

                {ghConfig.owner && ghConfig.repo && (
                  <p className="text-[11px] text-muted break-all">
                    Public database URL:{' '}
                    <span className="text-tealDeep font-medium">
                      {getPublicRawUrl(ghConfig)}
                    </span>
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={saveGitHubSettings}
                    className="px-4 py-2 rounded-xl border border-amber-900/15 bg-canvas text-tealDeep text-xs font-semibold hover:bg-amber-50 cursor-pointer"
                  >
                    Save Config
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleGitHubPush}
                    className="px-4 py-2 rounded-xl btn-primary text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    Push to GitHub
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleGitHubPull}
                    className="px-4 py-2 rounded-xl btn-accent text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Pull from GitHub
                  </button>
                </div>
              </div>

              {/* Manual Export / Import Backup */}
              <div className="bg-white rounded-3xl p-5 shadow-card space-y-3">
                <h4 className="font-display text-lg font-bold text-tealDeep">
                  JSON Backup (Export / Import)
                </h4>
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
                    Export awrshop-db.json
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

              {/* Cross-device sync guide */}
              <div className="bg-white rounded-3xl p-5 shadow-card space-y-2.5 text-sm text-ink/85 leading-relaxed">
                <h4 className="font-display text-lg font-bold text-tealDeep">
                  Keep Mobile &amp; Desktop in Sync (Vercel + GitHub)
                </h4>
                <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm">
                  <li>
                    Create a GitHub Fine-Grained Token with{' '}
                    <strong>Contents: Read &amp; Write</strong> on{' '}
                    <code className="bg-canvas px-1 rounded">
                      AwrShop/awrshop-website
                    </code>
                    .
                  </li>
                  <li>
                    For security, the token is stored only in your browser — paste it above{' '}
                    <strong>once on each device</strong> where you edit Admin (mobile and desktop),
                    then click <strong>Save Config</strong>.
                  </li>
                  <li>
                    Click <strong>Push to GitHub</strong> once after setup. Every future Admin save
                    on that device will auto-sync online immediately.
                  </li>
                  <li>
                    Visitors on desktop and mobile automatically load the latest live catalog from
                    GitHub without needing any token.
                  </li>
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
