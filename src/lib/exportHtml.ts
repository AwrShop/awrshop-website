import type {
  AdBanner,
  Category,
  HeroSlide,
  Product,
  Review,
  SiteSettings,
} from '../types';

function esc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

export function buildStorefrontHtml(data: {
  settings: SiteSettings;
  heroSlides: HeroSlide[];
  adBanners: AdBanner[];
  categories: Category[];
  products: Product[];
  reviews: Review[];
}): string {
  const { settings, heroSlides, categories, products, reviews } = data;
  const approvedReviews = reviews.filter((r) => r.status === 'approved');
  const brand = esc(settings.brandName || 'AwrShop');
  const tagline = esc(settings.tagline || '');
  const waDigits = String(settings.whatsappNumber || settings.dialerNumber || '9059085972').replace(/\D/g, '') || '9059085972';
  const waPhone = waDigits.length === 10 ? `91${waDigits}` : waDigits;

  const payload = {
    brandName: settings.brandName || 'AwrShop',
    tagline: settings.tagline || '',
    logo: settings.logo || '',
    waPhone,
    deliveryCharge: Number(settings.deliveryCharge ?? 30),
    freeDeliveryThreshold: Number(settings.freeDeliveryThreshold ?? 299),
    upiId: settings.upiId || '',
    upiOwnerName: settings.upiOwnerName || settings.brandName || 'AwrShop',
    upiQrImage: settings.upiQrImage || '',
    footerText: settings.footerText || '',
    heroSlides: heroSlides.map((h) => ({ id: h.id, image: h.image, linkUrl: h.linkUrl || '' })),
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      image: c.image,
      comingSoon: Boolean(c.comingSoon),
    })),
    products: products.map((p) => ({
      id: p.id,
      title: p.title,
      categoryId: p.categoryId,
      subcategory: p.subcategory || '',
      quantity: p.quantity || '',
      price: Number(p.price || 0),
      originalPrice: Number(p.originalPrice || 0),
      description: p.description || '',
      image: p.image,
    })),
    reviews: approvedReviews.map((r) => ({
      name: r.name,
      rating: r.rating,
      date: r.date,
      comment: r.comment,
      reply: r.reply || '',
    })),
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${brand} — Storefront Snapshot</title>
  <meta name="description" content="${tagline}" />
  <style>
    :root {
      --canvas: #fdf8f0;
      --surface: #fffdf9;
      --teal: #0f4c5c;
      --terra: #d95d39;
      --sage: #4f772d;
      --ink: #1e293b;
      --muted: #64748b;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--canvas);
      color: var(--ink);
      line-height: 1.5;
    }
    header {
      position: sticky; top: 0; z-index: 20;
      background: #fff; border-bottom: 1px solid rgba(120,53,15,.12);
      padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand img { width: 40px; height: 40px; border-radius: 12px; object-fit: cover; background: var(--canvas); }
    .brand h1 { font-size: 18px; color: var(--teal); line-height: 1.1; }
    .brand p { font-size: 11px; color: var(--muted); }
    .cart-btn {
      background: var(--teal); color: #fff; border: 0; border-radius: 12px;
      padding: 8px 14px; font-weight: 700; font-size: 13px; cursor: pointer;
    }
    main { max-width: 1120px; margin: 0 auto; padding: 18px 16px 64px; }
    section { margin-bottom: 28px; }
    h2 { font-size: 20px; color: var(--teal); margin-bottom: 12px; }
    .hero { border-radius: 20px; overflow: hidden; box-shadow: 0 8px 24px rgba(15,76,92,.12); }
    .hero img { width: 100%; max-height: 360px; object-fit: cover; display: block; }
    .cats { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 12px; }
    .cat {
      background: #fff; border: 1px solid rgba(120,53,15,.1); border-radius: 16px;
      padding: 10px; text-align: center; cursor: pointer; font-weight: 700; font-size: 12px; color: var(--ink);
    }
    .cat.active { border-color: var(--teal); background: #eef6f7; }
    .cat img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 12px; margin-bottom: 6px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap: 14px; }
    .card {
      background: var(--surface); border-radius: 18px; overflow: hidden;
      border: 1px solid rgba(120,53,15,.08); box-shadow: 0 4px 14px rgba(15,76,92,.06);
      display: flex; flex-direction: column;
    }
    .card img { width: 100%; aspect-ratio: 1; object-fit: cover; background: var(--canvas); }
    .card-body { padding: 12px; text-align: center; display: flex; flex-direction: column; flex: 1; justify-content: space-between; gap: 8px; }
    .card h3 { font-size: 14px; color: var(--ink); }
    .qty { font-size: 11px; color: var(--sage); font-weight: 600; }
    .price { font-size: 15px; font-weight: 800; color: var(--teal); }
    .mrp { font-size: 11px; color: var(--muted); text-decoration: line-through; margin-left: 4px; }
    .add-btn {
      width: 100%; border: 0; border-radius: 10px; padding: 8px;
      background: var(--teal); color: #fff; font-weight: 700; font-size: 12px; cursor: pointer;
    }
    .reviews { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
    .rev { background: #fff; border-radius: 16px; padding: 14px; border: 1px solid rgba(120,53,15,.08); }
    .stars { color: #f59e0b; font-size: 13px; margin-bottom: 4px; }
    .modal-bg {
      position: fixed; inset: 0; background: rgba(0,0,0,.45);
      display: none; align-items: center; justify-content: center; padding: 16px; z-index: 50;
    }
    .modal-bg.open { display: flex; }
    .modal {
      background: #fff; border-radius: 20px; width: 100%; max-width: 440px;
      max-height: 90vh; overflow-y: auto; padding: 20px;
    }
    .row { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
    .wa-btn {
      width: 100%; border: 0; border-radius: 12px; padding: 12px;
      background: #16a34a; color: #fff; font-weight: 700; font-size: 14px; cursor: pointer; margin-top: 10px;
    }
    .input { width: 100%; padding: 9px 11px; border-radius: 10px; border: 1px solid #cbd5e1; margin-bottom: 8px; font-size: 13px; }
    footer {
      background: #fff; border-top: 1px solid rgba(120,53,15,.1);
      text-align: center; padding: 18px 16px; font-size: 12px; color: var(--muted);
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <img id="logoImg" alt="${brand}" />
      <div>
        <h1>${brand}</h1>
        <p>${tagline}</p>
      </div>
    </div>
    <button class="cart-btn" onclick="openCart()">Cart (<span id="cartCount">0</span>)</button>
  </header>
  <main>
    <section id="heroWrap"></section>
    <section>
      <h2>Categories</h2>
      <div id="cats" class="cats"></div>
    </section>
    <section>
      <div class="row">
        <h2 id="prodHeading" style="margin:0">Products</h2>
        <button id="showAllBtn" class="cart-btn" style="background:var(--terra);display:none" onclick="selectCat('')">Show All</button>
      </div>
      <div id="products" class="grid"></div>
    </section>
    <section id="reviewsWrap" style="display:none">
      <h2>Customer Reviews</h2>
      <div id="reviews" class="reviews"></div>
    </section>
  </main>
  <footer id="footerTxt"></footer>

  <div id="cartModal" class="modal-bg" onclick="if(event.target===this)closeCart()">
    <div class="modal">
      <div class="row">
        <h2 style="margin:0">Your Cart</h2>
        <button onclick="closeCart()" style="border:0;background:#f1f5f9;border-radius:50%;width:32px;height:32px;cursor:pointer">✕</button>
      </div>
      <div id="cartList"></div>
      <div id="cartSummary" style="margin:10px 0;font-weight:700;color:var(--teal)"></div>
      <input id="custName" class="input" placeholder="Your Name" />
      <input id="custPhone" class="input" placeholder="Mobile Number" />
      <textarea id="custAddr" class="input" rows="2" placeholder="Delivery Address"></textarea>
      <button class="wa-btn" onclick="sendWhatsApp()">Order on WhatsApp</button>
      <div id="upiBox" style="margin-top:12px;text-align:center"></div>
    </div>
  </div>

  <script>
    const DATA = ${safeJsonForScript(payload)};
    const cart = {};
    let activeCat = '';

    document.getElementById('logoImg').src = DATA.logo;
    document.getElementById('footerTxt').textContent = DATA.footerText || ('© ' + new Date().getFullYear() + ' ' + DATA.brandName);
    if (DATA.heroSlides.length) {
      document.getElementById('heroWrap').innerHTML = '<div class="hero"><img src="' + DATA.heroSlides[0].image + '" alt="Banner" loading="lazy" /></div>';
    }

    function escHtml(s) {
      return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function renderCats() {
      const box = document.getElementById('cats');
      box.innerHTML = DATA.categories.map(c =>
        '<button class="cat ' + (activeCat === c.id ? 'active' : '') + '" onclick="selectCat(\'' + escHtml(c.id) + '\')">' +
        '<img src="' + escHtml(c.image) + '" alt="' + escHtml(c.name) + '" loading="lazy" />' +
        '<div>' + escHtml(c.name) + (c.comingSoon ? ' (Soon)' : '') + '</div></button>'
      ).join('');
    }

    function selectCat(id) {
      const cat = DATA.categories.find(c => c.id === id);
      if (cat && cat.comingSoon) { alert(cat.name + ' — Coming Soon!'); return; }
      activeCat = id;
      document.getElementById('prodHeading').textContent = cat ? cat.name : 'Products';
      document.getElementById('showAllBtn').style.display = id ? 'inline-block' : 'none';
      renderCats();
      renderProducts();
    }

    function renderProducts() {
      const list = activeCat ? DATA.products.filter(p => p.categoryId === activeCat) : DATA.products;
      const box = document.getElementById('products');
      box.innerHTML = list.map(p =>
        '<div class="card">' +
        '<img src="' + escHtml(p.image) + '" alt="' + escHtml(p.title) + '" loading="lazy" />' +
        '<div class="card-body"><div>' +
        '<h3>' + escHtml(p.title) + '</h3>' +
        (p.quantity ? '<div class="qty">' + escHtml(p.quantity) + '</div>' : '') +
        '<div><span class="price">₹' + p.price + '</span>' +
        (p.originalPrice > p.price ? '<span class="mrp">₹' + p.originalPrice + '</span>' : '') +
        '</div></div>' +
        '<button class="add-btn" onclick="addCart(\'' + escHtml(p.id) + '\')">+ Add to Cart</button>' +
        '</div></div>'
      ).join('') || '<p>No products in this category yet.</p>';
    }

    function addCart(id) {
      cart[id] = (cart[id] || 0) + 1;
      updateCartBadge();
    }

    function changeQty(id, d) {
      cart[id] = (cart[id] || 0) + d;
      if (cart[id] <= 0) delete cart[id];
      updateCartBadge();
      renderCart();
    }

    function updateCartBadge() {
      const totalQty = Object.values(cart).reduce((a, b) => a + b, 0);
      document.getElementById('cartCount').textContent = String(totalQty);
    }

    function renderCart() {
      const entries = Object.entries(cart).map(([id, qty]) => ({ p: DATA.products.find(x => x.id === id), qty })).filter(x => x.p);
      const list = document.getElementById('cartList');
      if (!entries.length) {
        list.innerHTML = '<p style="color:#64748b;font-size:13px">Your cart is empty.</p>';
        document.getElementById('cartSummary').textContent = '';
        return;
      }
      let sub = 0;
      list.innerHTML = entries.map(({ p, qty }) => {
        sub += p.price * qty;
        return '<div class="row" style="background:#fdf8f0;padding:8px;border-radius:10px;font-size:12px">' +
          '<div><strong>' + escHtml(p.title) + '</strong><br>₹' + p.price + ' × ' + qty + '</div>' +
          '<div><button onclick="changeQty(\'' + escHtml(p.id) + '\',-1)">-</button> ' +
          '<button onclick="changeQty(\'' + escHtml(p.id) + '\',1)">+</button></div></div>';
      }).join('');
      const free = DATA.freeDeliveryThreshold > 0 && sub >= DATA.freeDeliveryThreshold;
      const del = free ? 0 : DATA.deliveryCharge;
      document.getElementById('cartSummary').textContent =
        'Subtotal: ₹' + sub + ' | Delivery: ' + (free ? 'FREE' : '₹' + del) + ' | Total: ₹' + (sub + del);
    }

    function openCart() { renderCart(); document.getElementById('cartModal').classList.add('open'); }
    function closeCart() { document.getElementById('cartModal').classList.remove('open'); }

    function sendWhatsApp() {
      const entries = Object.entries(cart).map(([id, qty]) => ({ p: DATA.products.find(x => x.id === id), qty })).filter(x => x.p);
      if (!entries.length) return alert('Add items to your cart first.');
      const name = document.getElementById('custName').value.trim() || 'Customer';
      const phone = document.getElementById('custPhone').value.trim();
      const addr = document.getElementById('custAddr').value.trim();
      let sub = 0;
      const lines = ['*' + DATA.brandName + ' — New Order*', ''];
      entries.forEach(({ p, qty }, i) => {
        sub += p.price * qty;
        lines.push((i + 1) + '. ' + p.title + ' (Qty ' + qty + ' × ₹' + p.price + ' = ₹' + (p.price * qty) + ')');
      });
      const free = DATA.freeDeliveryThreshold > 0 && sub >= DATA.freeDeliveryThreshold;
      const del = free ? 0 : DATA.deliveryCharge;
      lines.push('', 'Total: ₹' + (sub + del), 'Name: ' + name, 'Mobile: ' + phone, 'Address: ' + addr);
      window.open('https://wa.me/' + DATA.waPhone + '?text=' + encodeURIComponent(lines.join('\\n')), '_blank');
    }

    if (DATA.upiId) {
      document.getElementById('upiBox').innerHTML =
        (DATA.upiQrImage ? '<img src="' + escHtml(DATA.upiQrImage) + '" alt="UPI QR" style="width:140px;height:140px;object-fit:contain;border:1px solid #e2e8f0;border-radius:10px;padding:4px" /><br>' : '') +
        '<div style="font-size:12px;color:#475569">UPI ID: <strong>' + escHtml(DATA.upiId) + '</strong></div>';
    }

    if (DATA.reviews.length) {
      document.getElementById('reviewsWrap').style.display = 'block';
      document.getElementById('reviews').innerHTML = DATA.reviews.map(r =>
        '<div class="rev"><div class="stars">' + '★'.repeat(Math.max(1, Math.min(5, r.rating || 5))) + '</div>' +
        '<p style="font-size:13px">' + escHtml(r.comment) + '</p>' +
        '<div style="font-size:11px;color:#64748b;margin-top:6px"><strong>' + escHtml(r.name) + '</strong> · ' + escHtml(r.date) + '</div>' +
        (r.reply ? '<div style="margin-top:6px;font-size:11px;color:#0f4c5c;background:#f0fdfa;padding:6px 8px;border-radius:8px">Reply: ' + escHtml(r.reply) + '</div>' : '') +
        '</div>'
      ).join('');
    }

    renderCats();
    renderProducts();
  </script>
</body>
</html>`;
}

export function downloadStorefrontHtml(data: {
  settings: SiteSettings;
  heroSlides: HeroSlide[];
  adBanners: AdBanner[];
  categories: Category[];
  products: Product[];
  reviews: Review[];
}): number {
  const html = buildStorefrontHtml(data);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const slug = (data.settings.brandName || 'awrshop')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') || 'awrshop';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-website.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return Math.max(1, Math.round(blob.size / 1024));
}
