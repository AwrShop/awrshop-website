import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  CartItem,
  Category,
  Order,
  Product,
  SiteSettings,
} from '../types';
import { formatCurrency } from '../lib/crypto';
import { DEFAULT_UPI_ID, DEFAULT_UPI_QR_IMAGE, DEFAULT_UPI_QR_SVG } from '../lib/seedData';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  categories: Category[];
  settings: SiteSettings;
  currentUser: AuthUser | null;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onClearCart: () => Promise<void>;
  onSaveAddress?: (address: string) => void;
  onPlaceOrder: (
    order: Omit<Order, 'id' | 'createdAt' | 'status'> & { id?: string }
  ) => Promise<void>;
  onRequireLogin: () => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function formatWhatsAppPhone(raw: string | undefined): string {
  const digits = String(raw || '9059085972').replace(/\D/g, '');
  if (!digits) return '919059085972';
  return digits.length === 10 ? `91${digits}` : digits;
}

export function CartDrawer({
  open,
  items,
  products,
  categories,
  settings,
  currentUser,
  onClose,
  onUpdateQty,
  onClearCart,
  onSaveAddress,
  onPlaceOrder,
  onRequireLogin,
  onToast,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [name, setName] = useState(currentUser?.name || '');
  const [mobile, setMobile] = useState(currentUser?.mobile || '');
  const [address, setAddress] = useState(currentUser?.address || '');
  const [deliveryMode, setDeliveryMode] = useState<'delivery' | 'pickup'>('delivery');
  const [pickupError, setPickupError] = useState('');
  const [payMethod, setPayMethod] = useState<'COD' | 'UPI'>('COD');
  const [utr, setUtr] = useState('');
  const [submittingAction, setSubmittingAction] = useState<'none' | 'whatsapp' | 'order'>('none');
  const [confirmClearCart, setConfirmClearCart] = useState(false);
  const [pendingWaOrder, setPendingWaOrder] = useState<{
    orderId: string;
    url: string;
    payload: Omit<Order, 'id' | 'createdAt' | 'status'> & { id?: string };
  } | null>(null);
  const openedCheckoutAtRef = useRef(0);
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);
  const submitting = submittingAction !== 'none';

  const pickupEnabled = settings.pickupEnabled !== false;
  const pickupStoreName = (settings.pickupStoreName || settings.brandName || 'AwrShop Store').trim();
  const pickupAddress = (settings.pickupAddress || '').trim();
  const pickupHours = (settings.pickupHours || '').trim();
  const pickupMapUrl = (settings.pickupMapUrl || '').trim();

  const { hasNonVeggies, allFreshVeggies } = useMemo(() => {
    if (!items.length) return { hasNonVeggies: false, allFreshVeggies: false };
    const prodMap = new Map(products.map((p) => [p.id, p]));
    const catMap = new Map(categories.map((c) => [c.id, c]));
    let nonVeggie = false;
    for (const item of items) {
      const baseId = item.productId.split('__')[0];
      const prod = prodMap.get(baseId);
      const cat = prod ? catMap.get(prod.categoryId) : undefined;
      const isVeggie = Boolean(
        cat &&
          (cat.id === 'cat-veggies' || /vegg|vegetable/i.test(cat.name || ''))
      );
      if (!isVeggie) {
        nonVeggie = true;
        break;
      }
    }
    return { hasNonVeggies: nonVeggie, allFreshVeggies: !nonVeggie };
  }, [items, products, categories]);

  useEffect(() => {
    if (!open || !currentUser) return;
    setName(currentUser.name || '');
    setMobile(currentUser.mobile || '');
    if (currentUser.address) {
      setAddress(currentUser.address);
      return;
    }
    try {
      const savedAddr = localStorage.getItem(`awrshop_addr_${currentUser.mobile}`);
      if (savedAddr) setAddress(savedAddr);
    } catch {
      // Ignore storage errors
    }
  }, [open, currentUser]);

  useEffect(() => {
    if (!pickupEnabled && deliveryMode === 'pickup') {
      setDeliveryMode('delivery');
    }
    if (hasNonVeggies && deliveryMode === 'pickup') {
      setPickupError(
        'Store PickUp is available only for Fresh Veggies category items. Remove other items to use PickUp.'
      );
    } else if (!hasNonVeggies) {
      setPickupError('');
    }
  }, [pickupEnabled, hasNonVeggies, deliveryMode]);

  useEffect(() => {
    if (!open || items.length === 0) {
      setConfirmClearCart(false);
      if (items.length === 0) setPendingWaOrder(null);
    }
  }, [open, items.length]);

  if (!open) return null;

  const isPickupActive = pickupEnabled && deliveryMode === 'pickup';
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price) * Number(item.qty),
    0
  );
  const freeThreshold = Number(settings.freeDeliveryThreshold ?? 299);
  const baseDelivery = Number(settings.deliveryCharge ?? 30);
  const qualifiesFreeDelivery =
    items.length > 0 && freeThreshold > 0 && subtotal >= freeThreshold;
  const delivery =
    items.length === 0 || isPickupActive
      ? 0
      : qualifiesFreeDelivery
      ? 0
      : baseDelivery;
  const remainingForFree =
    items.length > 0 &&
    !isPickupActive &&
    freeThreshold > 0 &&
    !qualifiesFreeDelivery
      ? freeThreshold - subtotal
      : 0;
  const total = subtotal + delivery;

  const upiIdRaw = (settings.upiId || DEFAULT_UPI_ID).trim();
  const isPlaceholderUpi = upiIdRaw.toLowerCase() === 'awrshop@upi';
  const qrImageSrc =
    !settings.upiQrImage || settings.upiQrImage === DEFAULT_UPI_QR_SVG
      ? DEFAULT_UPI_QR_IMAGE
      : settings.upiQrImage;
  const upiHref = `upi://pay?pa=${encodeURIComponent(upiIdRaw)}&pn=${encodeURIComponent(
    settings.upiOwnerName || settings.brandName
  )}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
    `${settings.brandName} Order`
  )}`;

  const ensureLoggedIn = (): boolean => {
    if (!currentUser) {
      onToast('Please login to place an order', 'info');
      onRequireLogin();
      return false;
    }
    return true;
  };

  const handleSelectDeliveryMode = (mode: 'delivery' | 'pickup') => {
    if (mode === 'pickup') {
      if (!pickupEnabled) {
        onToast('Store PickUp is currently disabled.', 'info');
        return;
      }
      if (hasNonVeggies) {
        const msg =
          'Store PickUp is available only for Fresh Veggies category items. Remove other items to use PickUp.';
        setPickupError(msg);
        onToast(msg, 'error');
        return;
      }
      setPickupError('');
      setDeliveryMode('pickup');
    } else {
      setPickupError('');
      setDeliveryMode('delivery');
    }
  };

  const handleWhatsAppOrder = async () => {
    if (!ensureLoggedIn()) return;
    if (!items.length || submitting) return;
    if (isPickupActive && hasNonVeggies) {
      const msg =
        'Store PickUp is available only for Fresh Veggies category items. Remove other items to use PickUp.';
      setPickupError(msg);
      onToast(msg, 'error');
      return;
    }
    const custName = (name.trim() || currentUser?.name || '').trim();
    const custMobile = (mobile.trim() || currentUser?.mobile || '').trim();
    const storeLocText = pickupAddress || pickupStoreName;
    const custAddress = isPickupActive
      ? `Store PickUp — ${storeLocText}`
      : address.trim();

    if (!isPickupActive && !custAddress) {
      setName(custName);
      setMobile(custMobile);
      setStep('checkout');
      onToast('Please enter your delivery address before sending on WhatsApp', 'info');
      return;
    }
    if (!isPickupActive && custAddress) {
      try {
        if (currentUser?.mobile) {
          localStorage.setItem(`awrshop_addr_${currentUser.mobile}`, custAddress);
        }
      } catch {
        // Ignore storage errors
      }
      onSaveAddress?.(custAddress);
    }
    const orderId = 'ORD' + Date.now().toString().slice(-6);
    const paymentLabel = isPickupActive
      ? payMethod === 'UPI'
        ? utr.trim()
          ? `WhatsApp PickUp (UPI - ${utr.trim()})`
          : 'WhatsApp PickUp (UPI)'
        : 'WhatsApp PickUp (COD)'
      : payMethod === 'UPI'
      ? utr.trim()
        ? `WhatsApp Order (UPI - ${utr.trim()})`
        : 'WhatsApp Order (UPI)'
      : 'WhatsApp Order (COD)';
    const divider = '━━━━━━━━━━━━━━━━';
    const itemBlocks = items.map(
      (i, idx) =>
        `${idx + 1}. *${i.title}*\nQty: ${i.qty} × ${formatCurrency(i.price)} • *${formatCurrency(i.price * i.qty)}*`
    );
    const lines = [
      `🛒 *${settings.brandName} — New Order*`,
      `🧾 *Order No:* #${orderId}`,
      isPickupActive ? `🏪 *Order Type:* Store PickUp` : `🚚 *Order Type:* Home Delivery`,
      divider,
      `📦 *ITEMS (${items.length})*`,
      '',
      ...itemBlocks.flatMap((block, idx) =>
        idx < itemBlocks.length - 1 ? [block, ''] : [block]
      ),
      '',
      divider,
      `Subtotal     : ${formatCurrency(subtotal)}`,
      `Delivery Fee : ${isPickupActive ? 'FREE (PickUp)' : qualifiesFreeDelivery ? 'FREE' : formatCurrency(delivery)}`,
      divider,
      `💰 *GRAND TOTAL : ${formatCurrency(total)}*`,
      divider,
      `👤 *Name:* ${custName}`,
      `📞 *Mobile:* ${custMobile}`,
      isPickupActive
        ? `🏪 *PickUp Store:* ${pickupStoreName}\n📍 *Store Location:* ${storeLocText}${pickupHours ? `\n🕒 *Hours:* ${pickupHours}` : ''}`
        : `📍 *Address:* ${custAddress}`,
      `💳 *Payment:* ${paymentLabel}`,
    ];
    const waPhone = formatWhatsAppPhone(settings.whatsappNumber);
    const url = `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();

    // Keep cart intact until the customer confirms they actually sent the message in WhatsApp
    setPendingWaOrder({
      orderId,
      url,
      payload: {
        id: orderId,
        customerName: custName || 'Customer',
        mobile: custMobile,
        address: custAddress,
        deliveryMode: isPickupActive ? 'pickup' : 'delivery',
        items: [...items],
        total,
        paymentMethod: paymentLabel,
      },
    });
    drawerBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    onToast(
      'WhatsApp opened. Your cart is kept safe until you confirm you sent the order.',
      'info'
    );
  };

  const handleConfirmWhatsAppSent = async () => {
    if (!pendingWaOrder || submitting) return;
    setSubmittingAction('whatsapp');
    try {
      await onPlaceOrder(pendingWaOrder.payload);
      setPendingWaOrder(null);
      setStep('cart');
      setDeliveryMode('delivery');
      setUtr('');
    } finally {
      setSubmittingAction('none');
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiIdRaw);
      onToast('UPI ID copied', 'success');
    } catch {
      onToast(`UPI ID: ${upiIdRaw}`, 'info');
    }
  };

  const submitFinalOrder = async () => {
    if (!ensureLoggedIn()) return;
    if (!items.length || submitting) return;
    // Guard against accidental double-tap / transition clicks when entering Checkout
    if (Date.now() - openedCheckoutAtRef.current < 300) return;

    if (isPickupActive && hasNonVeggies) {
      const msg =
        'Store PickUp is available only for Fresh Veggies category items. Remove other items to use PickUp.';
      setPickupError(msg);
      onToast(msg, 'error');
      return;
    }

    const custName = (name.trim() || currentUser?.name || '').trim();
    const custMobile = (mobile.trim() || currentUser?.mobile || '').trim();
    const storeLocText = pickupAddress || pickupStoreName;
    const custAddress = isPickupActive
      ? `Store PickUp — ${storeLocText}`
      : address.trim();

    if (!custName) {
      onToast('Please enter your full name', 'error');
      return;
    }
    if (!custMobile) {
      onToast('Please enter your mobile number', 'error');
      return;
    }
    if (!isPickupActive && !custAddress) {
      onToast('Please enter your delivery address', 'error');
      return;
    }

    if (!isPickupActive && custAddress) {
      try {
        if (currentUser?.mobile) {
          localStorage.setItem(`awrshop_addr_${currentUser.mobile}`, custAddress);
        }
      } catch {
        // Ignore storage errors
      }
      onSaveAddress?.(custAddress);
    }
    setSubmittingAction('order');
    try {
      await onPlaceOrder({
        customerName: custName,
        mobile: custMobile,
        address: custAddress,
        deliveryMode: isPickupActive ? 'pickup' : 'delivery',
        items: [...items],
        total,
        paymentMethod: isPickupActive
          ? payMethod === 'UPI'
            ? utr.trim()
              ? `PickUp - UPI (${utr.trim()})`
              : 'PickUp - UPI'
            : 'PickUp - COD'
          : payMethod === 'UPI'
          ? utr.trim()
            ? `UPI Order (${utr.trim()})`
            : 'UPI Order'
          : 'COD Order',
      });
      setPendingWaOrder(null);
      setStep('cart');
      setDeliveryMode('delivery');
      setUtr('');
    } finally {
      setSubmittingAction('none');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitFinalOrder();
  };

  const openCheckout = (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!ensureLoggedIn()) return;
    setName(currentUser?.name || name);
    setMobile(currentUser?.mobile || mobile);
    if (currentUser?.address) setAddress(currentUser.address);
    setConfirmClearCart(false);
    openedCheckoutAtRef.current = Date.now();
    setStep('checkout');
    requestAnimationFrame(() => {
      drawerBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md h-full bg-canvas shadow-2xl flex flex-col fade-in">
        <div className="p-4 sm:p-5 bg-white border-b border-amber-900/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-terracotta" />
            <h3 className="font-display font-bold text-xl text-tealDeep">
              {step === 'checkout' ? 'Checkout' : 'Your Cart'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cart"
            className="w-9 h-9 rounded-full bg-canvas hover:bg-amber-100 flex items-center justify-center text-ink transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={drawerBodyRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {pendingWaOrder && items.length > 0 && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 space-y-2.5 shadow-sm fade-in">
              <div className="flex items-start gap-2">
                <MessageCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-emerald-900">
                    Did you send your WhatsApp order (#{pendingWaOrder.orderId})?
                  </p>
                  <p className="text-[11px] text-emerald-800/90 leading-relaxed">
                    Your cart items are kept safe until you confirm. Tap below after pressing Send in WhatsApp.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmWhatsAppSent()}
                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {submittingAction === 'whatsapp' ? 'Saving...' : 'Yes, I Sent It'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setPendingWaOrder(null)}
                  className="py-2 px-3 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-[11px] font-semibold hover:bg-emerald-100/60 cursor-pointer"
                >
                  Keep Cart
                </button>
              </div>
              <a
                href={pendingWaOrder.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                Re-open WhatsApp message
              </a>
            </div>
          )}

          {items.length === 0 ? (
            <div className="text-center py-16 text-muted text-sm">
              Your cart is empty. Add items to get started.
            </div>
          ) : step === 'cart' ? (
            <>
              <div className="flex items-center justify-between gap-2 pb-1">
                <span className="text-[11px] font-semibold text-muted">
                  {items.length} {items.length === 1 ? 'item' : 'items'} in cart
                </span>
                {confirmClearCart ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearCart();
                        setConfirmClearCart(false);
                        setPendingWaOrder(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-terracotta text-white text-[11px] font-bold cursor-pointer"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearCart(false)}
                      className="px-2 py-1 rounded-lg bg-white border border-amber-900/15 text-ink text-[11px] font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearCart(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-terracotta hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Clear Cart
                  </button>
                )}
              </div>
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="bg-white rounded-2xl p-3 shadow-card flex items-center gap-3 border border-amber-900/5"
                >
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-14 h-14 rounded-xl object-cover bg-canvas shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-ink truncate">
                      {item.title}
                    </h4>
                    <p className="text-xs font-bold text-tealDeep mt-0.5 tabular-nums">
                      {formatCurrency(item.price)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 bg-canvas rounded-xl px-1.5 py-1">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.productId, -1)}
                      aria-label="Decrease quantity"
                      className="w-6 h-6 rounded-lg bg-white text-tealDeep flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-bold w-5 text-center tabular-nums">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.productId, 1)}
                      aria-label="Increase quantity"
                      className="w-6 h-6 rounded-lg bg-white text-tealDeep flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </>
          ) : (
            <form
              id="awrshop-checkout-form"
              onSubmit={handleSubmitOrder}
              className="space-y-4"
            >
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="text-xs font-semibold text-tealDeep flex items-center gap-1 hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Cart
              </button>

              {pickupEnabled && (
                <div className="bg-white rounded-2xl p-4 shadow-card border border-amber-900/10 space-y-2.5">
                  <h4 className="font-bold text-sm text-tealDeep">
                    Delivery / PickUp Option
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectDeliveryMode('delivery')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                        !isPickupActive
                          ? 'bg-tealDeep text-white border-tealDeep'
                          : 'bg-canvas text-ink border-amber-900/15 hover:border-tealDeep'
                      }`}
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Home Delivery
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectDeliveryMode('pickup')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                        isPickupActive
                          ? 'bg-sage text-white border-sage'
                          : hasNonVeggies
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-canvas text-ink border-amber-900/15 hover:border-sage'
                      }`}
                    >
                      <Store className="w-3.5 h-3.5" />
                      Store PickUp
                    </button>
                  </div>
                  {allFreshVeggies && !isPickupActive && (
                    <p className="text-[11px] text-sage font-medium">
                      Fresh Veggies cart eligible for FREE Store PickUp!
                    </p>
                  )}
                  {pickupError && (
                    <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl p-2.5 text-[11px] font-semibold text-red-700">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{pickupError}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white rounded-2xl p-4 shadow-card border border-amber-900/10 space-y-2.5">
                <h4 className="font-bold text-sm text-tealDeep">
                  {isPickupActive ? 'PickUp Contact & Store Location' : 'Delivery Address'}
                </h4>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                />
                <input
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="Mobile Number"
                  className="w-full px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                />
                {isPickupActive ? (
                  <div className="bg-sage/10 border border-sage/30 rounded-xl p-3 space-y-1.5 text-xs">
                    <p className="font-bold text-tealDeep flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-sage" />
                      {pickupStoreName}
                    </p>
                    <p className="text-ink/85 flex items-start gap-1.5 leading-relaxed">
                      <MapPin className="w-3.5 h-3.5 text-terracotta shrink-0 mt-0.5" />
                      <span>
                        {pickupAddress ||
                          'Set your store pickup address in Admin → General & UPI'}
                      </span>
                    </p>
                    {pickupHours && (
                      <p className="text-[11px] text-muted flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-tealDeep shrink-0" />
                        <span>{pickupHours}</span>
                      </p>
                    )}
                    {pickupMapUrl && (
                      <a
                        href={pickupMapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-tealDeep hover:underline pt-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Open Store Location on Map
                      </a>
                    )}
                  </div>
                ) : (
                  <textarea
                    required
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House No., Street, Area, Landmark, Pincode"
                    className="w-full px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                  />
                )}
              </div>

              <div className="bg-white rounded-2xl p-4 shadow-card border border-amber-900/10 space-y-2.5">
                <h4 className="font-bold text-sm text-tealDeep">Payment Method</h4>
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-canvas cursor-pointer border border-amber-900/10">
                  <input
                    type="radio"
                    name="chk-pay"
                    checked={payMethod === 'COD'}
                    onChange={() => setPayMethod('COD')}
                    className="accent-tealDeep"
                  />
                  <span className="text-xs font-semibold text-ink">
                    Cash on Delivery (COD)
                  </span>
                </label>
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-canvas cursor-pointer border border-amber-900/10">
                  <input
                    type="radio"
                    name="chk-pay"
                    checked={payMethod === 'UPI'}
                    onChange={() => setPayMethod('UPI')}
                    className="accent-tealDeep"
                  />
                  <span className="text-xs font-semibold text-ink">
                    Pay via UPI Scanner
                  </span>
                </label>

                {payMethod === 'UPI' && (
                  <div className="pt-3 text-center space-y-2 border-t border-amber-900/10">
                    <img
                      src={qrImageSrc}
                      alt="UPI QR Code"
                      className="w-40 h-40 mx-auto rounded-xl object-contain bg-white border p-1.5 shadow-sm"
                    />
                    <p className="text-xs font-bold text-tealDeep">
                      {settings.upiOwnerName || settings.brandName}
                    </p>
                    <div className="inline-flex items-center gap-2 bg-canvas px-3 py-1 rounded-full border border-amber-900/10">
                      <span className="text-[11px] text-muted">
                        UPI ID: <strong className="text-ink">{upiIdRaw}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="text-[10px] font-bold text-tealDeep hover:underline cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                    {isPlaceholderUpi && (
                      <p className="text-[10px] text-terracotta font-semibold bg-terracotta/10 px-2.5 py-1 rounded-lg">
                        Update to your real UPI ID &amp; QR inside Admin → General &amp; UPI.
                      </p>
                    )}
                    <a
                      href={upiHref}
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-tealDeep text-white text-xs font-bold"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      Pay {formatCurrency(total)} via UPI App
                    </a>
                    <input
                      value={utr}
                      onChange={(e) => setUtr(e.target.value)}
                      placeholder="Transaction ID / UTR (optional)"
                      className="w-full px-3 py-1.5 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                    />
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl p-4 shadow-card border border-amber-900/10 space-y-1.5 text-xs">
                <h4 className="font-bold text-sm text-tealDeep mb-1">
                  Order Summary ({items.length})
                </h4>
                {items.map((i) => (
                  <div key={i.productId} className="flex justify-between gap-2">
                    <span className="truncate text-ink/85">
                      {i.title} × {i.qty}
                    </span>
                    <span className="font-semibold text-tealDeep tabular-nums shrink-0">
                      {formatCurrency(i.price * i.qty)}
                    </span>
                  </div>
                ))}
              </div>
            </form>
          )}
        </div>

        {items.length > 0 && (
          <div className="p-4 sm:p-5 bg-white border-t border-amber-900/10 space-y-3">
            {step === 'cart' && pickupEnabled && (
              <div className="space-y-2 pb-1">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectDeliveryMode('delivery')}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                      !isPickupActive
                        ? 'bg-tealDeep text-white border-tealDeep'
                        : 'bg-canvas text-ink border-amber-900/15 hover:border-tealDeep'
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectDeliveryMode('pickup')}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                      isPickupActive
                        ? 'bg-sage text-white border-sage'
                        : hasNonVeggies
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-canvas text-ink border-amber-900/15 hover:border-sage'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    Store PickUp
                  </button>
                </div>
                {pickupError && (
                  <div className="flex items-start gap-1.5 bg-red-50 border border-red-200 rounded-xl p-2 text-[11px] font-semibold text-red-700">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{pickupError}</span>
                  </div>
                )}
              </div>
            )}
            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Delivery</span>
                <span
                  className={
                    isPickupActive || qualifiesFreeDelivery
                      ? 'font-bold text-sage'
                      : ''
                  }
                >
                  {isPickupActive
                    ? 'FREE (PickUp)'
                    : qualifiesFreeDelivery
                    ? 'FREE'
                    : formatCurrency(delivery)}
                </span>
              </div>
              {!isPickupActive && freeThreshold > 0 && (
                <p
                  className={`text-[11px] font-medium ${
                    qualifiesFreeDelivery ? 'text-sage' : 'text-terracotta'
                  }`}
                >
                  {qualifiesFreeDelivery
                    ? `Free delivery unlocked (orders ${formatCurrency(freeThreshold)}+)`
                    : `Add ${formatCurrency(remainingForFree)} more for FREE delivery`}
                </p>
              )}
              <div className="flex justify-between font-bold text-sm text-tealDeep pt-1 border-t border-amber-900/10">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <div key="cart-footer-actions" className="grid grid-cols-2 gap-2">
                <button
                  key="btn-wa-cart"
                  type="button"
                  disabled={submitting}
                  onClick={handleWhatsAppOrder}
                  className="py-2.5 rounded-xl btn-whatsapp text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <MessageCircle className="w-4 h-4" />
                  {submittingAction === 'whatsapp' ? 'Saving...' : 'WhatsApp'}
                </button>
                <button
                  key="btn-open-checkout"
                  type="button"
                  onClick={openCheckout}
                  className="py-2.5 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                >
                  Checkout
                </button>
              </div>
            ) : (
              <div key="checkout-footer-actions" className="grid grid-cols-3 gap-2">
                <button
                  key="btn-wa-checkout"
                  type="button"
                  disabled={submitting}
                  onClick={handleWhatsAppOrder}
                  className="py-3 rounded-xl btn-whatsapp text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                  title="Send formatted order on WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                  {submittingAction === 'whatsapp' ? 'Saving...' : 'WhatsApp'}
                </button>
                <button
                  key="btn-place-order"
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitFinalOrder()}
                  className="col-span-2 py-3 rounded-xl btn-accent text-white text-sm font-bold shadow cursor-pointer disabled:opacity-60"
                >
                  {submittingAction === 'order'
                    ? 'Placing Order...'
                    : `Place Order · ${formatCurrency(total)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
