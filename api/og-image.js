// Vercel Serverless Function: serves a real binary product thumbnail for WhatsApp/social crawlers
const PROJECT_ID = 'gen-lang-client-0011287671';
const DATABASE_ID = 'ai-studio-awrshopartisanma-de2b3b63-21f8-4c55-8985-cab78cb618de';

function getStrField(fields, key) {
  const f = fields && fields[key];
  return f && typeof f.stringValue === 'string' ? f.stringValue : '';
}

function getSafeId(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export default async function handler(req, res) {
  try {
    const id = getSafeId(req.query?.id);
    if (!id) {
      res.statusCode = 400;
      res.end('Missing product id');
      return;
    }

    const docUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/products/${encodeURIComponent(id)}`;
    const response = await fetch(docUrl);
    if (!response.ok) {
      res.statusCode = 404;
      res.end('Product not found');
      return;
    }

    const data = await response.json();
    const img = getStrField(data.fields, 'image');
    if (!img) {
      res.statusCode = 404;
      res.end('No product image');
      return;
    }

    // Data URL uploaded from Admin (e.g. data:image/jpeg;base64,...)
    const dataMatch = img.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
    if (dataMatch) {
      const mime = dataMatch[1];
      const buffer = Buffer.from(dataMatch[2], 'base64');
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
      res.statusCode = 200;
      res.end(buffer);
      return;
    }

    // SVG data URI fallback
    if (img.startsWith('data:image/svg+xml')) {
      const commaIdx = img.indexOf(',');
      const svgBody = commaIdx >= 0 ? decodeURIComponent(img.slice(commaIdx + 1)) : '';
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.statusCode = 200;
      res.end(svgBody);
      return;
    }

    // External HTTPS URL
    if (/^https?:\/\//i.test(img)) {
      res.statusCode = 302;
      res.setHeader('Location', img);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.end();
      return;
    }

    // Relative asset path on same host
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'awrshop.vercel.app';
    const absPath = img.startsWith('/') ? img : `/${img}`;
    res.statusCode = 302;
    res.setHeader('Location', `${proto}://${host}${absPath}`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end();
  } catch {
    res.statusCode = 500;
    res.end('Image preview error');
  }
}
