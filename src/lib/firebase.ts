import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AdBanner,
  Category,
  HeroSlide,
  Order,
  Product,
  Review,
  SiteSettings,
  UserRecord,
} from '../types';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);

export const ADMIN_EMAIL = 'vivibazar23@gmail.com';
export const CUSTOMER_EMAIL_DOMAIN = 'customer.awrshop.vercel.app';
export const SITE_SETTINGS_DOC_ID = 'main';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isQuotaExceededError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    msg.includes('resource-exhausted') ||
    msg.includes('quota limit exceeded') ||
    msg.includes('quota exceeded') ||
    msg.includes('429')
  );
}

export function isFirebaseAdminEmailVerified(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export async function checkAdminDocExists(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function signInAdminWithPassword(password: string): Promise<{
  user: User;
  authorized: boolean;
}> {
  const result = await signInWithEmailAndPassword(
    auth,
    ADMIN_EMAIL,
    password
  );
  const authorized =
    isFirebaseAdminEmailVerified(result.user) ||
    (await checkAdminDocExists(result.user.uid));
  return { user: result.user, authorized };
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function normalizeMobileKey(mobile: string): string {
  return String(mobile || '').replace(/\D/g, '').slice(0, 24);
}

export function customerEmailFromMobile(mobile: string): string {
  return `${normalizeMobileKey(mobile)}@${CUSTOMER_EMAIL_DOMAIN}`;
}

export function isCustomerAuthUser(user: User | null): boolean {
  return Boolean(
    user?.email &&
      user.email.toLowerCase().endsWith(`@${CUSTOMER_EMAIL_DOMAIN}`)
  );
}

export function extractMobileFromCustomerEmail(
  email: string | null | undefined
): string {
  if (!email) return '';
  const lower = email.toLowerCase();
  if (!lower.endsWith(`@${CUSTOMER_EMAIL_DOMAIN}`)) return '';
  return normalizeMobileKey(lower.split('@')[0]);
}

export async function fetchCloudUserProfile(
  mobile: string
): Promise<UserRecord | null> {
  const cleanMobile = normalizeMobileKey(mobile);
  if (cleanMobile.length < 6) return null;
  try {
    const snap = await getDoc(doc(db, 'users', cleanMobile));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      authUid: d.authUid ? String(d.authUid) : undefined,
      name: String(d.name || 'Customer'),
      mobile: String(d.mobile || snap.id),
      address: d.address ? String(d.address) : '',
      createdAt: d.createdAt ? String(d.createdAt) : undefined,
    };
  } catch {
    return null;
  }
}

export async function registerCustomerAccount(
  name: string,
  mobile: string,
  password: string,
  address = ''
): Promise<UserRecord> {
  const cleanMobile = normalizeMobileKey(mobile);
  if (cleanMobile.length < 6) {
    throw new Error('Please enter a valid mobile number (at least 6 digits).');
  }
  const cleanName = clampStr(name.trim() || 'Customer', 100);
  const cleanAddr = clampStr(address.trim(), 400);
  const email = customerEmailFromMobile(cleanMobile);
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const nowIso = new Date().toISOString();
  const payload = {
    id: cleanMobile,
    authUid: cred.user.uid,
    name: cleanName,
    mobile: cleanMobile,
    address: cleanAddr,
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', cleanMobile), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${cleanMobile}`);
  }
  return {
    id: cleanMobile,
    authUid: cred.user.uid,
    name: cleanName,
    mobile: cleanMobile,
    address: cleanAddr,
    createdAt: nowIso,
  };
}

export async function signInCustomerAccount(
  mobile: string,
  password: string
): Promise<UserRecord> {
  const cleanMobile = normalizeMobileKey(mobile);
  if (cleanMobile.length < 6) {
    throw new Error('Please enter a valid mobile number.');
  }
  const email = customerEmailFromMobile(cleanMobile);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const existing = await fetchCloudUserProfile(cleanMobile);
  if (existing) {
    if (existing.authUid !== cred.user.uid) {
      await updateDoc(doc(db, 'users', cleanMobile), {
        authUid: cred.user.uid,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
    return { ...existing, authUid: cred.user.uid };
  }
  // Ensure a profile doc exists in Firestore so Admin sees the user in Excel
  const nowIso = new Date().toISOString();
  const fallback: UserRecord = {
    id: cleanMobile,
    authUid: cred.user.uid,
    name: cred.user.displayName || 'Customer',
    mobile: cleanMobile,
    address: '',
    createdAt: nowIso,
  };
  await setDoc(doc(db, 'users', cleanMobile), {
    ...fallback,
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);
  return fallback;
}

export async function saveCloudUserAddress(
  mobile: string,
  name: string,
  address: string
): Promise<void> {
  const cleanMobile = normalizeMobileKey(mobile);
  const uid = auth.currentUser?.uid;
  if (cleanMobile.length < 6 || !uid) return;
  const cleanName = clampStr(name.trim() || 'Customer', 100);
  const cleanAddr = clampStr(address.trim(), 400);
  const ref = doc(db, 'users', cleanMobile);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: cleanName,
        address: cleanAddr,
        authUid: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: cleanMobile,
        authUid: uid,
        name: cleanName,
        mobile: cleanMobile,
        address: cleanAddr,
        createdAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${cleanMobile}`);
  }
}

// Version bump lets public storefronts check just 1 doc (siteSettings/main)
// instead of re-downloading every product/banner/category on every page load.
async function bumpCatalogVersion(): Promise<void> {
  try {
    await updateDoc(doc(db, 'siteSettings', SITE_SETTINGS_DOC_ID), {
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if siteSettings/main doesn't exist yet or quota reached
  }
}

const clampStr = (val: string | undefined, max: number): string =>
  String(val ?? '').slice(0, max);

const safeId = (val: string): string =>
  val.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || 'item-' + Date.now();

function sanitizeSettingsPayload(s: SiteSettings) {
  const cleanPhone = String(s.whatsappNumber || s.dialerNumber || '9059085972').replace(/\D/g, '') || '9059085972';
  const cleanDialer = String(s.dialerNumber || cleanPhone).replace(/\D/g, '') || cleanPhone;
  return {
    id: SITE_SETTINGS_DOC_ID,
    brandName: clampStr(s.brandName.trim() || 'AwrShop', 80),
    tagline: clampStr(s.tagline, 240),
    logo: clampStr(s.logo, 80000),
    whatsappNumber: clampStr(cleanPhone, 24),
    dialerNumber: clampStr(cleanDialer, 24),
    deliveryCharge: Math.max(0, Math.min(100000, Number(s.deliveryCharge || 0))),
    freeDeliveryThreshold: Math.max(
      0,
      Math.min(1000000, Number(s.freeDeliveryThreshold ?? 299))
    ),
    pickupEnabled: s.pickupEnabled !== false,
    pickupStoreName: clampStr(s.pickupStoreName ?? 'AwrShop Store', 100),
    pickupAddress: clampStr(s.pickupAddress ?? '', 400),
    pickupHours: clampStr(s.pickupHours ?? '9:00 AM – 8:00 PM (Daily)', 100),
    pickupMapUrl: clampStr(s.pickupMapUrl ?? '', 500),
    upiOwnerName: clampStr(s.upiOwnerName, 100),
    upiId: clampStr(s.upiId, 100),
    upiQrImage: clampStr(s.upiQrImage, 120000),
    footerText: clampStr(s.footerText, 240),
    socials: {
      dialer: clampStr(s.socials?.dialer || `tel:${cleanDialer}`, 80),
      facebook: clampStr(s.socials?.facebook || 'https://facebook.com', 300),
      instagram: clampStr(s.socials?.instagram || 'https://instagram.com', 300),
      youtube: clampStr(s.socials?.youtube || 'https://youtube.com', 300),
    },
    pages: {
      about: {
        title: clampStr(s.pages?.about?.title || 'About Us', 80),
        content: clampStr(s.pages?.about?.content || '', 4000),
      },
      terms: {
        title: clampStr(s.pages?.terms?.title || 'Terms & Policies', 80),
        content: clampStr(s.pages?.terms?.content || '', 4000),
      },
      contact: {
        title: clampStr(s.pages?.contact?.title || 'Contact Us', 80),
        content: clampStr(s.pages?.contact?.content || '', 4000),
      },
    },
    updatedAt: serverTimestamp(),
  };
}

function sanitizeHeroSlidePayload(slide: HeroSlide) {
  const id = safeId(slide.id);
  const payload: Record<string, unknown> = {
    id,
    image: clampStr(slide.image, 250000),
    order: Math.max(0, Math.min(1000, Number(slide.order ?? 0))),
    updatedAt: serverTimestamp(),
  };
  if (slide.title !== undefined) payload.title = clampStr(slide.title, 120);
  if (slide.subtitle !== undefined) payload.subtitle = clampStr(slide.subtitle, 260);
  if (slide.cta !== undefined) payload.cta = clampStr(slide.cta, 60);
  if (slide.categoryId !== undefined) payload.categoryId = clampStr(slide.categoryId, 128);
  if (slide.linkUrl !== undefined) payload.linkUrl = clampStr(slide.linkUrl, 500);
  return { id, payload };
}

function sanitizeAdBannerPayload(banner: AdBanner) {
  const id = safeId(banner.id);
  const payload: Record<string, unknown> = {
    id,
    image: clampStr(banner.image, 250000),
    order: Math.max(0, Math.min(1000, Number(banner.order ?? 0))),
    updatedAt: serverTimestamp(),
  };
  if (banner.title !== undefined) payload.title = clampStr(banner.title, 120);
  if (banner.subtitle !== undefined) payload.subtitle = clampStr(banner.subtitle, 260);
  if (banner.linkUrl !== undefined) payload.linkUrl = clampStr(banner.linkUrl, 500);
  return { id, payload };
}

function sanitizeCategoryPayload(cat: Category) {
  const id = safeId(cat.id);
  const subs = (cat.subcategories || [])
    .map((s) => clampStr(String(s).trim(), 80))
    .filter(Boolean)
    .slice(0, 30);
  return {
    id,
    payload: {
      id,
      name: clampStr(cat.name.trim() || 'Category', 80),
      image: clampStr(cat.image, 150000),
      subcategories: subs,
      comingSoon: Boolean(cat.comingSoon),
      order: Math.max(0, Math.min(1000, Number(cat.order ?? 0))),
      updatedAt: serverTimestamp(),
    },
  };
}

function sanitizeProductPayload(prod: Product) {
  const id = safeId(prod.id);
  const imgs = (prod.images || [])
    .map((u) => clampStr(String(u).trim(), 200000))
    .filter(Boolean)
    .slice(0, 3);
  const payload: Record<string, unknown> = {
    id,
    title: clampStr(prod.title.trim() || 'Product', 140),
    categoryId: clampStr(prod.categoryId || 'general', 128),
    subcategory: clampStr(prod.subcategory || '', 80),
    quantity: clampStr(prod.quantity || '', 60),
    price: Math.max(0, Math.min(10000000, Number(prod.price || 0))),
    originalPrice: Math.max(0, Math.min(10000000, Number(prod.originalPrice || 0))),
    inStock: Boolean(prod.inStock),
    description: clampStr(prod.description || '', 1000),
    image: clampStr(prod.image, 200000),
    images: imgs.length ? imgs : [clampStr(prod.image, 200000)],
    updatedAt: serverTimestamp(),
  };
  return { id, payload };
}

function sanitizeReviewPayload(rev: Review) {
  const id = safeId(rev.id);
  return {
    id,
    payload: {
      id,
      name: clampStr(rev.name.trim() || 'Customer', 80),
      rating: Math.max(1, Math.min(5, Number(rev.rating || 5))),
      date: clampStr(rev.date || new Date().toISOString().split('T')[0], 24),
      status: rev.status === 'approved' ? 'approved' : 'pending',
      reply: clampStr(rev.reply || '', 500),
      comment: clampStr(rev.comment.trim() || 'Great!', 600),
      updatedAt: serverTimestamp(),
    },
  };
}

export async function saveCloudSettings(settings: SiteSettings): Promise<void> {
  const path = `siteSettings/${SITE_SETTINGS_DOC_ID}`;
  try {
    await setDoc(doc(db, 'siteSettings', SITE_SETTINGS_DOC_ID), sanitizeSettingsPayload(settings));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudHeroSlide(slide: HeroSlide): Promise<void> {
  const { id, payload } = sanitizeHeroSlidePayload(slide);
  try {
    await setDoc(doc(db, 'heroSlides', id), payload);
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `heroSlides/${id}`);
  }
}

export async function deleteCloudHeroSlide(slideId: string): Promise<void> {
  const id = safeId(slideId);
  try {
    await deleteDoc(doc(db, 'heroSlides', id));
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `heroSlides/${id}`);
  }
}

export async function saveCloudAdBanner(banner: AdBanner): Promise<void> {
  const { id, payload } = sanitizeAdBannerPayload(banner);
  try {
    await setDoc(doc(db, 'adBanners', id), payload);
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adBanners/${id}`);
  }
}

export async function saveCloudCategory(cat: Category): Promise<void> {
  const { id, payload } = sanitizeCategoryPayload(cat);
  try {
    await setDoc(doc(db, 'categories', id), payload);
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${id}`);
  }
}

export async function deleteCloudCategory(catId: string): Promise<void> {
  const id = safeId(catId);
  try {
    await deleteDoc(doc(db, 'categories', id));
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
  }
}

export async function saveCloudProduct(prod: Product): Promise<void> {
  const { id, payload } = sanitizeProductPayload(prod);
  try {
    await setDoc(doc(db, 'products', id), payload);
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
  }
}

export async function deleteCloudProduct(prodId: string): Promise<void> {
  const id = safeId(prodId);
  try {
    await deleteDoc(doc(db, 'products', id));
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
  }
}

export async function saveCloudReview(rev: Review): Promise<void> {
  const { id, payload } = sanitizeReviewPayload(rev);
  try {
    await setDoc(doc(db, 'reviews', id), payload);
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${id}`);
  }
}

export async function deleteCloudReview(revId: string): Promise<void> {
  const id = safeId(revId);
  try {
    await deleteDoc(doc(db, 'reviews', id));
    await bumpCatalogVersion();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${id}`);
  }
}

export async function saveCloudReviewSubmission(rev: Review): Promise<void> {
  const id = safeId(rev.id);
  const payload = {
    id,
    name: clampStr(rev.name.trim() || 'Customer', 80),
    rating: Math.max(1, Math.min(5, Number(rev.rating || 5))),
    date: clampStr(rev.date || new Date().toISOString().split('T')[0], 24),
    status: 'pending' as const,
    reply: '',
    comment: clampStr(rev.comment.trim() || 'Great!', 600),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reviews', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function saveCloudUser(user: UserRecord): Promise<void> {
  const cleanMobile = normalizeMobileKey(user.mobile || user.id);
  const uid = user.authUid || auth.currentUser?.uid;
  if (cleanMobile.length < 6 || !uid) return;
  const ref = doc(db, 'users', cleanMobile);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        authUid: uid,
        name: clampStr((user.name || 'Customer').trim(), 100),
        address: clampStr((user.address || '').trim(), 400),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: cleanMobile,
        authUid: uid,
        name: clampStr((user.name || 'Customer').trim(), 100),
        mobile: cleanMobile,
        address: clampStr((user.address || '').trim(), 400),
        createdAt: clampStr(user.createdAt || new Date().toISOString(), 40),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${cleanMobile}`);
  }
}

export async function deleteCloudUser(userId: string): Promise<void> {
  const id = safeId(userId);
  try {
    await deleteDoc(doc(db, 'users', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${id}`);
  }
}

export async function deleteCloudOrder(orderId: string): Promise<void> {
  const id = safeId(orderId);
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', id));
    batch.delete(doc(db, 'orderStatus', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `orders/${id}`);
  }
}

export async function deleteCloudOrdersBulk(orderIds: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(orderIds.map((raw) => safeId(raw)).filter(Boolean)));
  const chunkSize = 200; // 2 deletes per order => <= 400 writes per batch (< 500 limit)
  try {
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const chunk = uniqueIds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, 'orders', id));
        batch.delete(doc(db, 'orderStatus', id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'orders_bulk');
  }
}

export async function saveCloudOrder(order: Order): Promise<void> {
  const id = safeId(order.id);
  const cleanItems = (order.items || []).slice(0, 50).map((item) => ({
    id: clampStr(item.id || item.productId, 128),
    productId: clampStr(item.productId, 128),
    title: clampStr(item.title, 140),
    price: Math.max(0, Math.min(10000000, Number(item.price || 0))),
    image: clampStr(item.image, 120000),
    qty: Math.max(1, Math.min(999, Math.round(Number(item.qty || 1)))),
  }));
  const currentUid = order.userUid || auth.currentUser?.uid;
  const payload: Record<string, unknown> = {
    id,
    userMobile: clampStr((order.userMobile || order.mobile || '').trim(), 24),
    customerName: clampStr(order.customerName.trim() || 'Customer', 100),
    mobile: clampStr((order.mobile || '').trim(), 24),
    address: clampStr((order.address || '').trim(), 400),
    deliveryMode: order.deliveryMode === 'pickup' ? 'pickup' : 'delivery',
    items: cleanItems,
    total: Math.max(0, Math.min(10000000, Number(order.total || 0))),
    paymentMethod: clampStr(order.paymentMethod || 'COD Order', 60),
    status: 'Pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (currentUid) {
    payload.userUid = clampStr(currentUid, 128);
  }
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', id), payload);
    batch.set(doc(db, 'orderStatus', id), {
      id,
      status: 'Pending',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${id}`);
  }
}

export async function updateCloudOrderStatus(
  orderId: string,
  status: Order['status']
): Promise<void> {
  const id = safeId(orderId);
  try {
    // Update the PII-free status mirror even for older orders created before orderStatus existed
    await setDoc(doc(db, 'orderStatus', id), {
      id,
      status,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'orders', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${id}`);
  }
}

const VALID_ORDER_STATUSES = new Set<Order['status']>([
  'Pending',
  'Confirmed',
  'Shipped',
  'Delivered',
  'Cancelled',
]);

export async function getCloudOrderStatuses(
  orderIds: string[]
): Promise<Record<string, Order['status']>> {
  const result: Record<string, Order['status']> = {};
  const uniqueIds = Array.from(
    new Set(orderIds.map((raw) => safeId(raw)).filter(Boolean))
  ).slice(0, 20);
  await Promise.all(
    uniqueIds.map(async (id) => {
      try {
        const snap = await getDoc(doc(db, 'orderStatus', id));
        if (!snap.exists()) return;
        const st = String(snap.data().status || '') as Order['status'];
        if (VALID_ORDER_STATUSES.has(st)) {
          result[id] = st;
        }
      } catch {
        // Ignore individual offline/missing status lookups
      }
    })
  );
  return result;
}

export async function syncFullCatalogToCloud(data: {
  settings: SiteSettings;
  heroSlides: HeroSlide[];
  adBanners: AdBanner[];
  categories: Category[];
  products: Product[];
  reviews: Review[];
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'siteSettings', SITE_SETTINGS_DOC_ID),
      sanitizeSettingsPayload(data.settings)
    );
    for (const h of data.heroSlides.slice(0, 20)) {
      const { id, payload } = sanitizeHeroSlidePayload(h);
      batch.set(doc(db, 'heroSlides', id), payload);
    }
    for (const b of data.adBanners.slice(0, 20)) {
      const { id, payload } = sanitizeAdBannerPayload(b);
      batch.set(doc(db, 'adBanners', id), payload);
    }
    for (const c of data.categories.slice(0, 40)) {
      const { id, payload } = sanitizeCategoryPayload(c);
      batch.set(doc(db, 'categories', id), payload);
    }
    for (const p of data.products.slice(0, 100)) {
      const { id, payload } = sanitizeProductPayload(p);
      batch.set(doc(db, 'products', id), payload);
    }
    for (const r of data.reviews.slice(0, 50)) {
      const { id, payload } = sanitizeReviewPayload(r);
      batch.set(doc(db, 'reviews', id), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_sync');
  }
}

export async function seedCloudCatalogIfMissing(data: {
  settings: SiteSettings;
  heroSlides: HeroSlide[];
  adBanners: AdBanner[];
  categories: Category[];
  products: Product[];
  reviews: Review[];
}): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'siteSettings', SITE_SETTINGS_DOC_ID));
    // Never risk overwriting real server data when reading from an empty offline cache
    if (snap.exists() || snap.metadata?.fromCache) return false;
    await syncFullCatalogToCloud(data);
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `siteSettings/${SITE_SETTINGS_DOC_ID}`);
  }
}
