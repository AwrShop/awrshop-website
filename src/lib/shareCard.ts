import type { Product } from '../types';
import { formatCurrency } from './crypto';

export function getProductShareUrl(productId: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('product', productId);
  return url.toString();
}

export function getProductShareText(
  product: Product,
  brandName: string,
  shareUrl: string
): string {
  const priceLine =
    product.originalPrice > product.price
      ? `${formatCurrency(product.price)} (MRP ${formatCurrency(product.originalPrice)})`
      : formatCurrency(product.price);
  return `${product.title}\nPrice: ${priceLine}\nShop at ${brandName}: ${shareUrl}`;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) {
    lines.push(current);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth) {
      let truncated = last;
      while (truncated.length > 3 && ctx.measureText(truncated + '…').width > maxWidth) {
        truncated = truncated.slice(0, -1);
      }
      lines[maxLines - 1] = truncated + '…';
    }
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generates a crisp PNG share card matching the requested horizontal layout:
 * Left: Product thumbnail | Right: Product name, price below name, product page link below price.
 */
export async function generateProductShareCardBlob(
  product: Product,
  brandName: string,
  shareUrl: string
): Promise<Blob | null> {
  const width = 960;
  const height = 420;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Painterly warm background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#FAF6F0');
  bgGrad.addColorStop(1, '#F3ECE1');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  ctx.save();
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 28);
  ctx.fillStyle = '#FFFDF9';
  ctx.shadowColor = 'rgba(15, 76, 92, 0.14)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(15, 76, 92, 0.1)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 28);
  ctx.stroke();

  // LEFT: Product Thumbnail
  const thumbX = 56;
  const thumbY = 56;
  const thumbSize = 308;

  ctx.save();
  drawRoundedRect(ctx, thumbX, thumbY, thumbSize, thumbSize, 22);
  ctx.clip();
  ctx.fillStyle = '#F5EFE6';
  ctx.fillRect(thumbX, thumbY, thumbSize, thumbSize);

  const img = await loadImage(product.image);
  if (img) {
    const scale = Math.max(thumbSize / img.width, thumbSize / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(
      img,
      thumbX + (thumbSize - dw) / 2,
      thumbY + (thumbSize - dh) / 2,
      dw,
      dh
    );
  } else {
    ctx.fillStyle = '#0F4C5C';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(brandName, thumbX + thumbSize / 2, thumbY + thumbSize / 2 + 10);
  }
  ctx.restore();

  // RIGHT: Brand kicker, Product Name, Price below Name, Link below Price
  const rightX = 404;
  const rightMaxW = width - rightX - 60;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#D95D39';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(brandName, rightX, 94);

  // Product Name
  ctx.fillStyle = '#222629';
  ctx.font = '700 36px "Playfair Display", Georgia, serif';
  const nameLines = wrapText(ctx, product.title, rightMaxW, 2);
  let cursorY = 148;
  for (const line of nameLines) {
    ctx.fillText(line, rightX, cursorY);
    cursorY += 44;
  }

  // Quantity note if present
  if (product.quantity) {
    ctx.fillStyle = '#4F772D';
    ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(product.quantity, rightX, cursorY + 4);
    cursorY += 32;
  } else {
    cursorY += 8;
  }

  // Price right below product name
  const priceText = formatCurrency(product.price);
  ctx.fillStyle = '#0F4C5C';
  ctx.font = '800 42px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(priceText, rightX, cursorY + 34);

  if (product.originalPrice > product.price) {
    const priceW = ctx.measureText(priceText).width;
    const mrpText = formatCurrency(product.originalPrice);
    ctx.fillStyle = '#6C757D';
    ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
    const mrpX = rightX + priceW + 18;
    const mrpY = cursorY + 30;
    ctx.fillText(mrpText, mrpX, mrpY);
    const mrpW = ctx.measureText(mrpText).width;
    ctx.strokeStyle = '#6C757D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mrpX, mrpY - 8);
    ctx.lineTo(mrpX + mrpW, mrpY - 8);
    ctx.stroke();
  }

  // Divider line
  const linkY = 304;
  ctx.strokeStyle = 'rgba(15, 76, 92, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rightX, linkY - 22);
  ctx.lineTo(rightX + rightMaxW, linkY - 22);
  ctx.stroke();

  // Product Page Link right below price
  ctx.fillStyle = '#6C757D';
  ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Product Link', rightX, linkY + 4);

  ctx.fillStyle = '#0F4C5C';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  const linkLines = wrapText(ctx, shareUrl, rightMaxW, 2);
  let lY = linkY + 32;
  for (const line of linkLines) {
    ctx.fillText(line, rightX, lY);
    lY += 24;
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.92);
  });
}

export async function downloadProductShareCard(
  product: Product,
  brandName: string,
  shareUrl: string
): Promise<boolean> {
  const blob = await generateProductShareCardBlob(product, brandName, shareUrl);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = product.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  a.href = url;
  a.download = `${slug || 'product'}-share.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}
