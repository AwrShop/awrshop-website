// Vercel Serverless Function: serves product-specific OpenGraph tags for WhatsApp/social link previews
const PROJECT_ID = 'gen-lang-client-0011287671';
const DATABASE_ID = 'ai-studio-awrshopartisanma-de2b3b63-21f8-4c55-8985-cab78cb618de';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStrField(fields, key) {
  const f = fields && fields[key];
  return f && typeof f.stringValue === 'string' ? f.stringValue : '';
}

function getNumField(fields, key) {
  const f = fields && fields[key];
  if (!f) return 0;
  if (typeof f.integerValue === 'string') return Number(f.integerValue);
  if (typeof f.doubleValue === 'number') return f.doubleValue;
  return 0;
}

function formatInr(amount) {
  const n = Number(amount || 0);
  if (!Number.isFinite(n)) return '₹0';
  return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

function getSafeId(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export default async function handler(req, res) {
  const id = getSafeId(req.query?.id);
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'awrshop.vercel.app';
  const origin = `${proto}://${host}`;
  const redirectUrl = id
    ? `${origin}/?product=${encodeURIComponent(id)}`
    : origin;

  let title = 'AwrShop — Artisan Marketplace';
  let description = 'Curated everyday essentials painted with quality, warmth, and trust.';
  let ogImage = '';
  let shareUrl = id ? `${origin}/p/${encodeURIComponent(id)}` : origin;

  if (id) {
    try {
      const [prodRes, setRes] = await Promise.all([
        fetch(
          `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/products/${encodeURIComponent(id)}`
        ),
        fetch(
          `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/siteSettings/main`
        ),
      ]);

      let brandName = 'AwrShop';
      if (setRes.ok) {
        const sData = await setRes.json();
        const b = getStrField(sData.fields, 'brandName');
        if (b) brandName = b;
      }

      if (prodRes.ok) {
        const pData = await prodRes.json();
        const prodTitle = getStrField(pData.fields, 'title') || 'Product';
        const price = getNumField(pData.fields, 'price');
        const origPrice = getNumField(pData.fields, 'originalPrice');
        const qty = getStrField(pData.fields, 'quantity');
        const pricePart = formatInr(price);
        const mrpPart = origPrice > price ? ` (MRP ${formatInr(origPrice)})` : '';
        const qtyPart = qty ? ` · ${qty}` : '';

        title = `${prodTitle} — ${pricePart}`;
        description = `Price: ${pricePart}${mrpPart}${qtyPart} | Shop at ${brandName}`;
        ogImage = `${origin}/api/og-image?id=${encodeURIComponent(id)}`;
      }
    } catch {
      // Keep default branding meta tags if upstream lookup fails
    }
  }

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="product" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${escapeHtml(shareUrl)}" />
    ${
      ogImage
        ? `<meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:width" content="400" />
    <meta property="og:image:height" content="400" />
    <meta property="og:image:alt" content="${escapeHtml(title)}" />`
        : ''
    }
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    ${ogImage ? `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />` : ''}
    <meta http-equiv="refresh" content="0;url=${escapeHtml(redirectUrl)}" />
  </head>
  <body style="font-family:sans-serif;padding:24px;color:#0F4C5C">
    <p>Opening product on <a href="${escapeHtml(redirectUrl)}">AwrShop</a>...</p>
    <script>window.location.replace(${JSON.stringify(redirectUrl)});</script>
  </body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=900');
  res.statusCode = 200;
  res.end(html);
}
