export interface CompressOptions {
  maxDim: number;
  targetMaxKB: number;
  initialQuality?: number;
  minQuality?: number;
  preserveTransparency?: boolean;
}

export interface CompressResult {
  dataUrl: string;
  originalKB: number;
  compressedKB: number;
  savedPercent: number;
  width: number;
  height: number;
  mimeType: string;
}

export const COMPRESS_PRESETS: Record<
  'logo' | 'upi' | 'category' | 'product' | 'banner',
  CompressOptions
> = {
  logo: { maxDim: 200, targetMaxKB: 18, initialQuality: 0.78, minQuality: 0.35, preserveTransparency: true },
  upi: { maxDim: 380, targetMaxKB: 30, initialQuality: 0.76, minQuality: 0.35 },
  category: { maxDim: 340, targetMaxKB: 25, initialQuality: 0.75, minQuality: 0.32 },
  product: { maxDim: 600, targetMaxKB: 48, initialQuality: 0.74, minQuality: 0.32 },
  banner: { maxDim: 960, targetMaxKB: 68, initialQuality: 0.72, minQuality: 0.3 },
};

function dataUrlByteSize(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || '';
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function supportsWebP(): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL('image/webp', 0.5).startsWith('data:image/webp');
  } catch {
    return false;
  }
}

function loadImageFromFile(file: File): Promise<{ img: HTMLImageElement; src: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = reader.result as string;
      const img = new Image();
      img.onload = () => resolve({ img, src });
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = src;
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses any uploaded image strictly into small KBs using WebP (or JPEG fallback).
 * Iteratively lowers quality and gently scales dimensions if still over targetMaxKB.
 */
export async function compressImageToKB(
  file: File,
  opts: CompressOptions
): Promise<CompressResult> {
  const originalKB = Math.max(1, Math.round(file.size / 1024));
  const { img } = await loadImageFromFile(file);

  const useWebP = supportsWebP();
  const mimeType = useWebP ? 'image/webp' : 'image/jpeg';
  const targetBytes = opts.targetMaxKB * 1024;
  const minQuality = opts.minQuality ?? 0.32;
  let quality = opts.initialQuality ?? 0.75;

  let scale = Math.min(1, opts.maxDim / Math.max(img.width, img.height, 1));
  let width = Math.max(1, Math.round(img.width * scale));
  let height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available.');
  }

  const renderDataUrl = (w: number, h: number, q: number): string => {
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    if (!useWebP || !opts.preserveTransparency) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL(mimeType, q);
  };

  let bestUrl = renderDataUrl(width, height, quality);
  let bestBytes = dataUrlByteSize(bestUrl);

  // Step 1: reduce quality until within target KB budget
  while (bestBytes > targetBytes && quality > minQuality) {
    quality = Math.max(minQuality, Number((quality - 0.08).toFixed(2)));
    const candidate = renderDataUrl(width, height, quality);
    const bytes = dataUrlByteSize(candidate);
    if (bytes < bestBytes) {
      bestUrl = candidate;
      bestBytes = bytes;
    }
  }

  // Step 2: if still above target KB budget, scale dimensions down slightly
  let shrinkSteps = 0;
  while (bestBytes > targetBytes && shrinkSteps < 4 && Math.max(width, height) > 160) {
    shrinkSteps += 1;
    width = Math.max(1, Math.round(width * 0.84));
    height = Math.max(1, Math.round(height * 0.84));
    const candidate = renderDataUrl(width, height, quality);
    const bytes = dataUrlByteSize(candidate);
    if (bytes < bestBytes) {
      bestUrl = candidate;
      bestBytes = bytes;
    }
  }

  const compressedKB = Math.max(1, Math.round(bestBytes / 1024));
  const savedPercent =
    originalKB > compressedKB
      ? Math.round(((originalKB - compressedKB) / originalKB) * 100)
      : 0;

  return {
    dataUrl: bestUrl,
    originalKB,
    compressedKB,
    savedPercent,
    width,
    height,
    mimeType,
  };
}
