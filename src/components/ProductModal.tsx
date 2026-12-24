import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Facebook,
  Instagram,
  Mail,
  MessageCircle,
  Send,
  Share2,
  ShoppingBag,
  X,
  Zap,
} from 'lucide-react';
import type { Category, Product } from '../types';
import { formatCurrency } from '../lib/crypto';
import {
  downloadProductShareCard,
  generateProductShareCardBlob,
  getProductShareText,
  getProductShareUrl,
} from '../lib/shareCard';

export interface ProductVariantChoice {
  label: string;
  price: number;
}

function parsePackVariants(product: Product): ProductVariantChoice[] {
  const desc = product.description || '';
  const match = desc.match(/Today's price:\s*([^\n]+)/i);
  if (!match) return [];
  const parts = match[1].split('•').map((s) => s.trim());
  const parsed: ProductVariantChoice[] = [];
  for (const part of parts) {
    const m = part.match(/^([A-Za-z0-9]+)\s*₹\s*(\d+(?:\.\d+)?)$/);
    if (m) {
      parsed.push({ label: m[1], price: Number(m[2]) });
    }
  }
  return parsed;
}

interface ProductModalProps {
  product: Product | null;
  category?: Category;
  brandName: string;
  onClose: () => void;
  onAddToCart: (product: Product, variant?: ProductVariantChoice) => void;
  onBuyNow: (product: Product, variant?: ProductVariantChoice) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function ProductModal({
  product,
  category,
  brandName,
  onClose,
  onAddToCart,
  onBuyNow,
  onToast,
}: ProductModalProps) {
  const [activeImage, setActiveImage] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [busyCard, setBusyCard] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);

  useEffect(() => {
    setActiveImage(0);
    setShareOpen(false);
    setCopiedLink(false);
    setSelectedVariantIdx(0);
  }, [product?.id]);

  if (!product) return null;

  const variants = parsePackVariants(product);
  const activeVariant = variants.length ? variants[selectedVariantIdx] || variants[0] : undefined;
  const displayPrice = activeVariant ? activeVariant.price : product.price;
  const displayOriginalPrice =
    activeVariant && product.price > 0
      ? Math.round((product.originalPrice / product.price) * activeVariant.price)
      : product.originalPrice;

  const shareProductObj: Product = activeVariant
    ? {
        ...product,
        title: `${product.title} — ${activeVariant.label}`,
        price: activeVariant.price,
        originalPrice: displayOriginalPrice,
        quantity: activeVariant.label,
      }
    : product;

  const images = [
    product.image,
    ...(Array.isArray(product.images) ? product.images : []),
  ].filter((src, idx, arr) => Boolean(src) && arr.indexOf(src) === idx);

  const mainImage = images[activeImage] || product.image;
  const discount =
    displayOriginalPrice > displayPrice
      ? Math.round(
          ((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100
        )
      : 0;

  const shareUrl = getProductShareUrl(product.id);
  const shareText = getProductShareText(shareProductObj, brandName, shareUrl);

  const handleCopyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedLink(true);
    onToast(msg, 'success');
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleNativeShare = async () => {
    if (!navigator.share) {
      await handleCopyText(shareText, 'Share details copied to clipboard');
      return;
    }
    setBusyCard(true);
    try {
      const blob = await generateProductShareCardBlob(shareProductObj, brandName, shareUrl);
      const file = blob
        ? new File([blob], 'product-share.png', { type: 'image/png' })
        : null;

      if (
        file &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `${shareProductObj.title} — ${formatCurrency(shareProductObj.price)}`,
          text: shareText,
          files: [file],
        });
      } else {
        await navigator.share({
          title: `${shareProductObj.title} — ${formatCurrency(shareProductObj.price)}`,
          text: shareText,
          url: shareUrl,
        });
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name !== 'AbortError') {
        await handleCopyText(shareText, 'Share details copied to clipboard');
      }
    } finally {
      setBusyCard(false);
    }
  };

  const handleDownloadCard = async () => {
    setBusyCard(true);
    try {
      const ok = await downloadProductShareCard(shareProductObj, brandName, shareUrl);
      if (ok) {
        onToast('Share card image saved', 'success');
      } else {
        onToast('Could not create share card image', 'error');
      }
    } finally {
      setBusyCard(false);
    }
  };

  const handleInstagramShare = async () => {
    setBusyCard(true);
    try {
      await handleCopyText(
        shareText,
        'Caption & link copied — attach saved image on Instagram'
      );
      await downloadProductShareCard(shareProductObj, brandName, shareUrl);
    } finally {
      setBusyCard(false);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const emailUrl = `mailto:?subject=${encodeURIComponent(
    `${shareProductObj.title} — ${formatCurrency(shareProductObj.price)} | ${brandName}`
  )}&body=${encodeURIComponent(shareText)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    shareUrl
  )}&quote=${encodeURIComponent(`${shareProductObj.title} — ${formatCurrency(shareProductObj.price)}`)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(
    shareUrl
  )}&text=${encodeURIComponent(
    `${shareProductObj.title}\nPrice: ${formatCurrency(shareProductObj.price)}`
  )}`;
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `${shareProductObj.title} — ${formatCurrency(shareProductObj.price)} at ${brandName}`
  )}&url=${encodeURIComponent(shareUrl)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
    >
      <div
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-4xl bg-surface sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row fade-in">
        {/* Top-Right Controls: Small Share Icon beside Close Button */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShareOpen((prev) => !prev)}
            aria-label="Share product"
            title="Share product"
            className={`h-9 px-3 rounded-full flex items-center gap-1.5 text-xs font-semibold shadow-md border transition cursor-pointer ${
              shareOpen
                ? 'bg-tealDeep text-white border-tealDeep'
                : 'bg-white/95 text-tealDeep border-amber-900/10 hover:bg-tealDeep hover:text-white'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product view"
            className="w-9 h-9 rounded-full bg-white/95 text-ink border border-amber-900/10 flex items-center justify-center shadow-md hover:bg-canvas transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Left: Product Gallery (hidden on mobile while share panel is open so card sits front & center) */}
        <div className={`${shareOpen ? 'hidden md:flex' : 'flex'} md:w-1/2 bg-canvas flex-col justify-center p-4 sm:p-6 shrink-0`}>
          <div className="aspect-square sm:aspect-[4/3] md:aspect-square w-full rounded-2xl overflow-hidden bg-white shadow-card flex items-center justify-center">
            <img
              src={mainImage}
              alt={product.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex items-center justify-center gap-2.5 mt-3">
              {images.slice(0, 3).map((src, idx) => (
                <button
                  key={src + idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`w-14 h-14 rounded-xl overflow-hidden border-2 bg-white transition cursor-pointer ${
                    idx === activeImage
                      ? 'border-tealDeep shadow-sm'
                      : 'border-amber-900/10 hover:border-tealDeep/50'
                  }`}
                >
                  <img
                    src={src}
                    alt={`${product.title} view ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module + Expandable Share Sheet */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 flex flex-col justify-between gap-5">
          {shareOpen ? (
            <div className="space-y-4 pt-10 md:pt-8 fade-in">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-tealDeep">
                  Share Product
                </h3>
                <button
                  type="button"
                  onClick={() => setShareOpen(false)}
                  className="text-xs font-semibold text-muted hover:text-tealDeep underline cursor-pointer"
                >
                  Back to details
                </button>
              </div>

              {/* Exact requested share card preview: Image LEFT | Name, Price below name, Link below price */}
              <div className="bg-canvas rounded-2xl p-3.5 border border-amber-900/10 flex items-center gap-3.5">
                <img
                  src={product.image}
                  alt={shareProductObj.title}
                  referrerPolicy="no-referrer"
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl object-cover bg-white shrink-0 shadow-sm"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="font-display font-bold text-base sm:text-lg text-ink leading-snug line-clamp-2">
                    {shareProductObj.title}
                  </h4>
                  <div className="flex items-baseline gap-2 tabular-nums">
                    <span className="text-lg font-extrabold text-tealDeep">
                      {formatCurrency(shareProductObj.price)}
                    </span>
                    {shareProductObj.originalPrice > shareProductObj.price && (
                      <span className="text-xs text-muted line-through">
                        {formatCurrency(shareProductObj.originalPrice)}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-tealDeep/90 break-all line-clamp-2 pt-0.5">
                    {shareUrl}
                  </p>
                </div>
              </div>

              {/* Native Device Share (mobile & supported desktop) */}
              <button
                type="button"
                disabled={busyCard}
                onClick={handleNativeShare}
                className="w-full py-2.5 px-4 rounded-xl btn-primary text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Share2 className="w-4 h-4" />
                {busyCard
                  ? 'Preparing card...'
                  : 'Share Thumbnail Card (WhatsApp / Apps)'}
              </button>

              {/* Social Platform Grid */}
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-green-600/10 text-green-700 hover:bg-green-600/15 text-xs font-semibold transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                <a
                  href={emailUrl}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-tealDeep/10 text-tealDeep hover:bg-tealDeep/15 text-xs font-semibold transition"
                >
                  <Mail className="w-4 h-4" />
                  Email
                </a>
                <button
                  type="button"
                  disabled={busyCard}
                  onClick={handleInstagramShare}
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-pink-600/10 text-pink-700 hover:bg-pink-600/15 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                >
                  <Instagram className="w-4 h-4" />
                  Instagram
                </button>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-blue-600/10 text-blue-700 hover:bg-blue-600/15 text-xs font-semibold transition"
                >
                  <Facebook className="w-4 h-4" />
                  Facebook
                </a>
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-sky-600/10 text-sky-700 hover:bg-sky-600/15 text-xs font-semibold transition"
                >
                  <Send className="w-4 h-4" />
                  Telegram
                </a>
                <a
                  href={twitterUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-neutral-800/10 text-ink hover:bg-neutral-800/15 text-xs font-semibold transition"
                >
                  <Share2 className="w-4 h-4" />
                  X / Post
                </a>
              </div>

              {/* Direct Copy & PNG Card Download */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopyText(shareUrl, 'Product link copied')}
                  className="py-2.5 px-3 rounded-xl border border-amber-900/15 bg-white hover:bg-canvas text-tealDeep text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-sage" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedLink ? 'Copied' : 'Copy Link'}
                </button>
                <button
                  type="button"
                  disabled={busyCard}
                  onClick={handleDownloadCard}
                  className="py-2.5 px-3 rounded-xl border border-amber-900/15 bg-white hover:bg-canvas text-tealDeep text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save Card PNG
                </button>
              </div>
              <p className="text-[11px] text-muted leading-relaxed">
                Instagram does not allow direct web link posts — tap Instagram to
                download the card image and copy the product text and link ready to paste.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3 pt-4 md:pt-8">
                {/* Clean unboxed metadata per editorial typography */}
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted">
                  <span>{category?.name || 'Product'}</span>
                  {product.subcategory && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{product.subcategory}</span>
                    </>
                  )}
                  {(activeVariant?.label || product.quantity) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-sage font-semibold">
                        {activeVariant ? activeVariant.label : product.quantity}
                      </span>
                    </>
                  )}
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink leading-tight">
                  {product.title}
                </h2>

                <div className="flex items-baseline gap-3 tabular-nums pt-1">
                  <span className="text-3xl font-bold text-tealDeep">
                    {formatCurrency(displayPrice)}
                  </span>
                  {displayOriginalPrice > displayPrice && (
                    <>
                      <span className="text-base text-muted line-through">
                        {formatCurrency(displayOriginalPrice)}
                      </span>
                      <span className="text-xs font-bold text-terracotta">
                        {discount}% off
                      </span>
                    </>
                  )}
                </div>

                {/* Pack Size Selector for cut vegetables & leafy greens */}
                {variants.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-xs font-bold text-tealDeep">
                      Select Pack Size
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {variants.map((v, idx) => (
                        <button
                          key={v.label}
                          type="button"
                          onClick={() => setSelectedVariantIdx(idx)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer tabular-nums ${
                            idx === selectedVariantIdx
                              ? 'bg-tealDeep text-white border-tealDeep shadow-sm'
                              : 'bg-canvas text-ink border-amber-900/15 hover:border-tealDeep'
                          }`}
                        >
                          {v.label} · {formatCurrency(v.price)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-sm sm:text-[15px] text-ink/80 leading-relaxed whitespace-pre-line pt-2 border-t border-amber-900/10">
                  {product.description || 'Quality assured product from AwrShop.'}
                </p>

                <p className="text-xs text-muted pt-1">
                  Availability:{' '}
                  <span className="font-semibold text-sage">
                    {product.inStock ? 'In stock · Ready to dispatch' : 'Out of stock'}
                  </span>
                </p>
              </div>

              <div className="space-y-2.5 pt-2">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product, activeVariant);
                      onClose();
                    }}
                    className="py-3 px-4 rounded-xl btn-primary text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    Add to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => onBuyNow(product, activeVariant)}
                    className="py-3 px-4 rounded-xl btn-accent text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Zap className="w-4 h-4" />
                    Buy Now
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="w-full py-2.5 rounded-xl border border-amber-900/15 text-tealDeep text-xs font-semibold hover:bg-canvas flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share Product Card &amp; Link
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
