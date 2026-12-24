import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  X,
} from 'lucide-react';
import type { AuthUser, CartItem, Order, SiteSettings } from '../types';
import { formatCurrency } from '../lib/crypto';
import { DEFAULT_UPI_ID, DEFAULT_UPI_QR_IMAGE, DEFAULT_UPI_QR_SVG } from '../lib/seedData';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: SiteSettings;
  currentUser: AuthUser | null;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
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
  settings,
  currentUser,
  onClose,
  onUpdateQty,
  onPlaceOrder,
  onRequireLogin,
  onToast,
}: CartDrawerProps) {
  const [step, setStep] = useState<'cart' | 'checkout'>('cart');
  const [name, setName] = useState(currentUser?.name || '');
  const [mobile, setMobile] = useState(currentUser?.mobile || '');
  const [address, setAddress] = useState('');
  const [payMethod, setPayMethod] = useState<'COD' | 'UPI'>('COD');
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !currentUser) return;
    setName(currentUser.name || '');
    setMobile(currentUser.mobile || '');
    try {
      const savedAddr = localStorage.getItem(`awrshop_addr_${currentUser.mobile}`);
      if (savedAddr) setAddress(savedAddr);
    } catch {
      // Ignore storage errors
    }
  }, [open, currentUser]);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price) * Number(item.qty),
    0
  );
  const freeThreshold = Number(settings.freeDeliveryThreshold ?? 299);
  const baseDelivery = Number(settings.deliveryCharge ?? 30);
  const qualifiesFreeDelivery =
    items.length > 0 && freeThreshold > 0 && subtotal >= freeThreshold;
  const delivery =
    items.length === 0 ? 0 : qualifiesFreeDelivery ? 0 : baseDelivery;
  const remainingForFree =
    items.length > 0 && freeThreshold > 0 && !qualifiesFreeDelivery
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

  const handleWhatsAppOrder = async () => {
    if (!ensureLoggedIn()) return;
    if (!items.length || submitting) return;
    const custName = (name.trim() || currentUser?.name || '').trim();
    const custMobile = (mobile.trim() || currentUser?.mobile || '').trim();
    const custAddress = address.trim();
    if (!custAddress) {
      setName(custName);
      setMobile(custMobile);
      setStep('checkout');
      onToast('Please enter your delivery address before sending on WhatsApp', 'info');
      return;
    }
    try {
      if (currentUser?.mobile) {
        localStorage.setItem(`awrshop_addr_${currentUser.mobile}`, custAddress);
      }
    } catch {
      // Ignore storage errors
    }
    const orderId = 'ORD' + Date.now().toString().slice(-6);
    const paymentLabel =
      payMethod === 'UPI'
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
      divider,
      `📦 *ITEMS (${items.length})*`,
      '',
      ...itemBlocks.flatMap((block, idx) =>
        idx < itemBlocks.length - 1 ? [block, ''] : [block]
      ),
      '',
      divider,
      `Subtotal     : ${formatCurrency(subtotal)}`,
      `Delivery Fee : ${qualifiesFreeDelivery ? 'FREE' : formatCurrency(delivery)}`,
      divider,
      `💰 *GRAND TOTAL : ${formatCurrency(total)}*`,
      divider,
      `👤 *Name:* ${custName}`,
      `📞 *Mobile:* ${custMobile}`,
      `📍 *Address:* ${custAddress}`,
      `💳 *Payment:* ${paymentLabel}`,
    ];
    const waPhone = formatWhatsAppPhone(settings.whatsappNumber);
    const url = `https://wa.me/${waPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    // Open WhatsApp synchronously inside the click gesture so mobile/desktop browsers allow it
    link.click();

    setSubmitting(true);
    try {
      await onPlaceOrder({
        id: orderId,
        customerName: custName || 'Customer',
        mobile: custMobile,
        address: custAddress,
        items: [...items],
        total,
        paymentMethod: paymentLabel,
      });
      setStep('cart');
      setUtr('');
    } finally {
      setSubmitting(false);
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

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureLoggedIn()) return;
    if (!items.length || submitting) return;
    const custAddress = address.trim();
    try {
      if (currentUser?.mobile && custAddress) {
        localStorage.setItem(`awrshop_addr_${currentUser.mobile}`, custAddress);
      }
    } catch {
      // Ignore storage errors
    }
    setSubmitting(true);
    try {
      await onPlaceOrder({
        customerName: name.trim() || currentUser?.name || 'Customer',
        mobile: mobile.trim() || currentUser?.mobile || '',
        address: custAddress,
        items: [...items],
        total,
        paymentMethod:
          payMethod === 'UPI'
            ? utr.trim()
              ? `UPI Order (${utr.trim()})`
              : 'UPI Order'
            : 'COD Order',
      });
      setStep('cart');
      setUtr('');
    } finally {
      setSubmitting(false);
    }
  };

  const openCheckout = () => {
    if (!ensureLoggedIn()) return;
    setName(currentUser?.name || name);
    setMobile(currentUser?.mobile || mobile);
    setStep('checkout');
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

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {items.length === 0 ? (
            <div className="text-center py-16 text-muted text-sm">
              Your cart is empty. Add items to get started.
            </div>
          ) : step === 'cart' ? (
            items.map((item) => (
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
            ))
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

              <div className="bg-white rounded-2xl p-4 shadow-card border border-amber-900/10 space-y-2.5">
                <h4 className="font-bold text-sm text-tealDeep">Delivery Address</h4>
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
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House No., Street, Area, Landmark, Pincode"
                  className="w-full px-3 py-2 rounded-xl bg-canvas border border-amber-900/15 text-xs focus:outline-none focus:border-tealDeep"
                />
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
            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Delivery</span>
                <span className={qualifiesFreeDelivery ? 'font-bold text-sage' : ''}>
                  {qualifiesFreeDelivery ? 'FREE' : formatCurrency(delivery)}
                </span>
              </div>
              {freeThreshold > 0 && (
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
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleWhatsAppOrder}
                  className="py-2.5 rounded-xl btn-whatsapp text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <MessageCircle className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'WhatsApp'}
                </button>
                <button
                  type="button"
                  onClick={openCheckout}
                  className="py-2.5 rounded-xl btn-primary text-white text-xs font-semibold cursor-pointer"
                >
                  Checkout
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleWhatsAppOrder}
                  className="py-3 rounded-xl btn-whatsapp text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
                  title="Send formatted order on WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'WhatsApp'}
                </button>
                <button
                  type="submit"
                  form="awrshop-checkout-form"
                  disabled={submitting}
                  className="col-span-2 py-3 rounded-xl btn-accent text-white text-sm font-bold shadow cursor-pointer disabled:opacity-60"
                >
                  {submitting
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
