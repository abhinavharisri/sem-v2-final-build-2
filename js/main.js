/* ============================================================
   SEM® — main.js
   Nav scroll, hamburger, scroll reveal, counter animation,
   product modal, enquire modal, category filter, video reel,
   scroll progress bar, page fade
   ============================================================ */

// ── PAGE FADE ────────────────────────────────────────────────
document.body.classList.add('page-fade');

// Supply page-level breadcrumb structured data where a static page has none.
(function injectBreadcrumbSchema() {
  const hasBreadcrumb = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).some(script => script.textContent.includes('BreadcrumbList'));
  if (hasBreadcrumb || document.querySelector('script[data-sem-breadcrumb]')) return;
  const parts = location.pathname.split('/').filter(Boolean);
  if (!parts.length) return;
  const labels = { about:'About', products:'Products', applications:'Applications', downloads:'Downloads', distributors:'Distributors', contact:'Contact' };
  const items = [{ '@type':'ListItem', position:1, name:'Home', item:'https://www.superiorelectric.in/' }];
  let path = '';
  parts.forEach((part, index) => {
    path += '/' + part;
    items.push({ '@type':'ListItem', position:index + 2, name:labels[part] || part.replace(/-/g,' ').replace(/\b\w/g, c => c.toUpperCase()), item:'https://www.superiorelectric.in' + path + '/' });
  });
  const script = document.createElement('script');
  script.type = 'application/ld+json';
  script.dataset.semBreadcrumb = 'true';
  script.textContent = JSON.stringify({ '@context':'https://schema.org', '@type':'BreadcrumbList', itemListElement:items });
  document.head.appendChild(script);
})();

// ── SCROLL PROGRESS ──────────────────────────────────────────
const progressBar = document.createElement('div');
progressBar.className = 'scroll-progress';
document.body.prepend(progressBar);
window.addEventListener('scroll', () => {
  const h = document.documentElement;
  const pct = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100;
  progressBar.style.width = pct + '%';
}, { passive: true });

// ── SCROLL REVEAL ────────────────────────────────────────────
const revealObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('visible'); revealObs.unobserve(e.target); }
  });
}, { threshold: 0.08, rootMargin: '0px 0px -32px 0px' });

const staggerObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('visible'); staggerObs.unobserve(e.target); }
  });
}, { threshold: 0.05 });

document.querySelectorAll('[data-reveal]').forEach(el => revealObs.observe(el));
document.querySelectorAll('.stagger').forEach(el => staggerObs.observe(el));

// ── COUNTER ANIMATION ────────────────────────────────────────
function animCount(el, target, suffix) {
  const dur = 1800, start = performance.now();
  const tick = now => {
    const t = Math.min((now - start) / dur, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(ease * target).toLocaleString() + suffix;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const countObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      animCount(e.target, +e.target.dataset.count, e.target.dataset.suffix || '');
      countObs.unobserve(e.target);
    }
  });
}, { threshold: 0.5 });
document.querySelectorAll('[data-count]').forEach(el => {
  // the home hero figures gather from pixels instead (pixels.js), so they start at their final value
  if (el.closest('.home-hero-stat-value') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = (+el.dataset.count).toLocaleString() + (el.dataset.suffix || '');
    return;
  }
  countObs.observe(el);
});

// ── HERO VIDEO REEL ──────────────────────────────────────────
class VideoReel {
  constructor() {
    this.videos = [...document.querySelectorAll('.hero-visual .reel-video')];
    this.dots   = [...document.querySelectorAll('.hero-dot')];
    this.placeholder = document.getElementById('hero-placeholder');
    this.cur    = 0;
    this.timer  = null;
    this.hasLoaded = false;

    if (this.videos.length) {
      // Try to load first video, hide placeholder if it works
      const first = this.videos[0];
      first.addEventListener('canplay', () => {
        if (!this.hasLoaded) {
          this.hasLoaded = true;
          if (this.placeholder) this.placeholder.style.display = 'none';
          this.show(0);
          this.start();
        }
      }, { once: true });
      first.load();

      // If video fails, keep placeholder visible
      first.addEventListener('error', () => {
        if (this.placeholder) this.placeholder.style.display = 'flex';
      });
    }

    this.dots.forEach((d, i) => d.addEventListener('click', () => { this.show(i); this.start(); }));
  }
  show(i) {
    this.videos.forEach((v, j) => {
      v.style.opacity = j === i ? '1' : '0';
      if (j === i) { v.currentTime = 0; v.play().catch(() => {}); }
      else v.pause();
    });
    this.dots.forEach((d, j) => d.classList.toggle('active', j === i));
    this.cur = i;
  }
  start() {
    clearInterval(this.timer);
    if (this.videos.length < 2) return;
    this.timer = setInterval(() => this.show((this.cur + 1) % this.videos.length), 6000);
  }
}
new VideoReel();

// ── MODAL ────────────────────────────────────────────────────
const backdrop   = document.getElementById('modal-backdrop');
const modal      = document.getElementById('spec-modal');
const enquireOv  = document.getElementById('enquire-overlay');

let currentProductName = '';

function openModal(productId) {
  const p = (typeof getProductById === 'function') ? getProductById(productId) : null;
  if (!p || !modal) return;
  currentProductName = p.name;

  modal.querySelector('.modal-cat').textContent  = p.category;
  modal.querySelector('.modal-title').textContent = p.name;
  modal.querySelector('.modal-models').textContent = 'Models: ' + p.models.join(' · ');
  modal.querySelector('.modal-desc').textContent  = p.description;

  // Apps
  const appsEl = modal.querySelector('.modal-app-tags');
  appsEl.innerHTML = p.applications.map(a => `<span class="modal-app-tag">${a}</span>`).join('');

  // Spec table
  const wrap = modal.querySelector('.spec-wrap');
  if (p.specs && p.specs.length > 0) {
    const keys = Object.keys(p.specs[0]);
    const cols = p.spec_columns && p.spec_columns.length === keys.length
      ? p.spec_columns
      : keys.map(k => k.replace(/_/g,' ').replace(/\b\w/g, c => c.toUpperCase()));

    wrap.innerHTML = `<table class="spec-table">
      <thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
      <tbody>${p.specs.map(row =>
        `<tr>${keys.map(k => {
          const v = row[k];
          return `<td>${(v === null || v === undefined || v === '-') ? '—' : v}</td>`;
        }).join('')}</tr>`
      ).join('')}</tbody>
    </table>`;
  } else {
    wrap.innerHTML = '<p style="padding:20px;font-size:0.85rem;color:var(--text3);">Specifications available on request — contact us for detailed technical data.</p>';
  }

  // Note
  const noteEl = modal.querySelector('.modal-note');
  noteEl.textContent = p.note || '';
  noteEl.style.display = p.note ? 'block' : 'none';

  backdrop.classList.add('open');
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  backdrop && backdrop.classList.remove('open');
  modal && modal.classList.remove('open');
  document.body.style.overflow = '';
}

function openEnquire(name) {
  if (!enquireOv) return;
  const n = name || currentProductName || 'General Enquiry';
  enquireOv.querySelector('.enquire-product-name').textContent = n;
  enquireOv.classList.add('open');
}

function closeEnquire() {
  enquireOv && enquireOv.classList.remove('open');
}

// Event listeners
backdrop && backdrop.addEventListener('click', closeModal);
document.querySelectorAll('.modal-close-btn').forEach(b => b.addEventListener('click', closeModal));
document.getElementById('enquire-btn') && document.getElementById('enquire-btn').addEventListener('click', () => openEnquire());
document.getElementById('enquire-close-btn') && document.getElementById('enquire-close-btn').addEventListener('click', closeEnquire);
document.querySelector('.enquire-bg') && document.querySelector('.enquire-bg').addEventListener('click', closeEnquire);

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeEnquire(); }
});

// Product card click delegation
document.addEventListener('click', e => {
  const card = e.target.closest('[data-product-id]');
  if (card) openModal(card.dataset.productId);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('[data-product-id]');
  if (!card) return;
  e.preventDefault();
  openModal(card.dataset.productId);
});

// ── CATEGORY FILTER ──────────────────────────────────────────
document.querySelectorAll('.cat-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const cat = tab.dataset.cat;
    document.querySelectorAll('.product-card[data-cat]').forEach(card => {
      card.style.display = (cat === 'all' || card.dataset.cat === cat) ? '' : 'none';
    });
  });
});

// ── CONTACT FORM ─────────────────────────────────────────────
const cf = document.getElementById('contact-form');
if (cf) {
  const params = new URLSearchParams(window.location.search);
  const preset = (name, value) => {
    const field = cf.elements.namedItem(name);
    if (!field || !value) return;
    if (field.tagName === 'SELECT' && !Array.from(field.options).some(option => option.value === value)) {
      field.add(new Option(value, value));
    }
    field.value = value;
  };
  preset('product', params.get('product'));
  preset('enquiry_type', params.get('enquiry_type'));
  preset('message', params.get('requirements'));
  cf.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(cf).entries());
    const name = [d.first_name, d.last_name].filter(Boolean).join(' ');
    let msg = `*New Enquiry – SEM Air Moving Solutions*\n\n`;
    if (name)              msg += `*Name:* ${name}\n`;
    if (d.email)           msg += `*Email:* ${d.email}\n`;
    if (d.company)         msg += `*Company:* ${d.company}\n`;
    if (d.phone)           msg += `*Phone:* ${d.phone}\n`;
    if (d.enquiry_type)    msg += `*Enquiry Type:* ${d.enquiry_type}\n`;
    if (d.product)         msg += `*Product:* ${d.product}\n`;
    if (d.message)         msg += `\n*Requirements:*\n${d.message}`;
    document.dispatchEvent(new CustomEvent('sem:analytics', { detail: { event: 'contact_enquiry_started', product: d.product || '' } }));
    const waUrl = 'https://wa.me/919448283843?text=' + encodeURIComponent(msg.trim());
    window.open(waUrl, '_blank');
    showEnquiryReady(waUrl);
  });

  // Swap the form for a confirmation: pixels gather into a tick, and the next step is spelled out
  // (the enquiry is only sent once the customer presses send in WhatsApp).
  function showEnquiryReady(waUrl) {
    let panel = cf.parentElement.querySelector('.enquiry-ready');
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'enquiry-ready';
      panel.setAttribute('role', 'status');
      panel.innerHTML = '<canvas aria-hidden="true"></canvas>' +
        '<h3>Your enquiry is ready in WhatsApp</h3>' +
        '<p>Press send in WhatsApp to reach our team. If it did not open, <a class="enquiry-ready-link" target="_blank" rel="noopener">open WhatsApp here</a>.</p>' +
        '<button type="button" class="btn btn-outline btn-sm">Edit enquiry</button>';
      cf.after(panel);
      panel.querySelector('button').addEventListener('click', () => {
        panel.hidden = true;
        cf.hidden = false;
        cf.querySelector('input, select, textarea').focus();
      });
    }
    panel.querySelector('.enquiry-ready-link').href = waUrl;
    cf.hidden = true;
    panel.hidden = false;
    if (!window.SEMPixels) return;
    if (panel._tick) panel._tick.destroy();
    const tick = SEMPixels.pathShape(110, 84, 5, '#2A6496', ctx => {
      ctx.lineWidth = 13;
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(14, 44);
      ctx.lineTo(40, 68);
      ctx.lineTo(96, 14);
      ctx.stroke();
    });
    panel._tick = SEMPixels.morph(panel.querySelector('canvas'), { shapes: [tick], scatter: true, kick: 120 });
    panel._tick.goTo(0, { duration: 1.2, stagger: 0.4 });
  }
}

// ── SITE-WIDE CART DRAWER ────────────────────────────────────
(function initGlobalCart() {
  const cartBtns = Array.from(document.querySelectorAll('.nav-cart-btn'));
  if (!cartBtns.length || document.getElementById('cart-drawer')) return;

  const WA = '919448283843';
  const CUSTOMER_KEY = 'sem-customer-details';
  const customerFieldIds = ['global-cf-name', 'global-cf-company', 'global-cf-gst', 'global-cf-email', 'global-cf-phone'];
  let checkoutStep = 1;
  let cart = readCart();
  let lastCartTrigger = null;

  const drawerHtml = `
    <div class="global-cart-backdrop" id="global-cart-backdrop"></div>
    <div class="global-cart-drawer" id="global-cart-drawer" role="dialog" aria-modal="true" aria-labelledby="global-cart-title" tabindex="-1">
      <div class="global-cart-head">
        <div>
          <div class="global-cart-title" id="global-cart-title">Enquiry Cart</div>
          <div class="global-cart-sub">Complete your details to place order via WhatsApp</div>
        </div>
        <button class="global-cart-close" id="global-cart-close" aria-label="Close cart"><span class="ui-icon ui-icon-close" aria-hidden="true"></span></button>
      </div>
      <div class="global-checkout-progress" id="global-checkout-progress">
        <div class="global-checkout-step" data-step="1"><span class="global-checkout-dot">1</span><span class="global-checkout-label">Cart</span></div>
        <div class="global-checkout-step" data-step="2"><span class="global-checkout-dot">2</span><span class="global-checkout-label">Your Details</span></div>
        <div class="global-checkout-step" data-step="3"><span class="global-checkout-dot">3</span><span class="global-checkout-label">Summary</span></div>
      </div>
      <div class="global-cart-body">
        <div class="global-cart-panel show" id="global-cart-items"></div>
        <div class="global-cart-panel" id="global-cart-form">
          <div class="global-cart-form-title">Your Details — Required to Place Order</div>
          <div class="global-cf-row">
            <div class="global-cf-group">
              <label class="global-cf-label" for="global-cf-name">Full Name *</label>
              <input class="global-cf-input" id="global-cf-name" type="text" placeholder="Rajesh Kumar" autocomplete="name">
            </div>
            <div class="global-cf-group">
              <label class="global-cf-label" for="global-cf-company">Company *</label>
              <input class="global-cf-input" id="global-cf-company" type="text" placeholder="ABC Industries" autocomplete="organization">
            </div>
          </div>
          <div class="global-cf-group">
            <label class="global-cf-label" for="global-cf-gst">GST Number *</label>
            <div class="global-cf-wrap">
              <input class="global-cf-input" id="global-cf-gst" type="text" placeholder="22AAAAA0000A1Z5" maxlength="15" autocomplete="off" spellcheck="false">
              <div class="global-cf-tick" id="global-gst-tick"><span class="ui-icon ui-icon-check" aria-hidden="true"></span></div>
            </div>
            <div class="global-cf-hint" id="global-gst-hint">0 / 15 characters entered</div>
          </div>
          <div class="global-cf-row">
            <div class="global-cf-group">
              <label class="global-cf-label" for="global-cf-email">Email Address *</label>
              <div class="global-cf-wrap">
                <input class="global-cf-input" id="global-cf-email" type="email" placeholder="rajesh@company.com" autocomplete="email">
                <div class="global-cf-tick" id="global-email-tick"><span class="ui-icon ui-icon-check" aria-hidden="true"></span></div>
              </div>
              <div class="global-cf-hint" id="global-email-hint">Enter a valid email address</div>
            </div>
            <div class="global-cf-group">
              <label class="global-cf-label" for="global-cf-phone">Phone Number *</label>
              <div class="global-cf-wrap">
                <input class="global-cf-input" id="global-cf-phone" type="tel" placeholder="+91 98765 43210" autocomplete="tel">
                <div class="global-cf-tick" id="global-phone-tick"><span class="ui-icon ui-icon-check" aria-hidden="true"></span></div>
              </div>
              <div class="global-cf-hint" id="global-phone-hint">Enter a 10 digit mobile number</div>
            </div>
          </div>
        </div>
        <div class="global-cart-panel" id="global-order-summary"></div>
      </div>
      <div class="global-cart-foot">
        <div class="global-cart-summary" id="global-cart-summary"></div>
        <div class="global-cart-actions" id="global-cart-actions">
          <button class="global-cart-back" id="global-cart-back">Back</button>
          <button class="global-cart-next" id="global-cart-next">Continue</button>
          <button class="global-wa-btn" id="global-wa-btn" disabled>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.124.558 4.121 1.528 5.855L.057 23.882l6.186-1.443A11.944 11.944 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.885 0-3.652-.51-5.17-1.399l-.371-.218-3.844.896.934-3.739-.242-.386A9.955 9.955 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/></svg>
            Order on WhatsApp
          </button>
        </div>
        <button class="global-clear-btn" id="global-clear-btn"><span class="ui-icon ui-icon-trash" aria-hidden="true"></span> Clear Cart</button>
      </div>
    </div>`;

  document.body.insertAdjacentHTML('beforeend', drawerHtml);

  cartBtns.forEach(cartBtn => cartBtn.addEventListener('click', e => {
    e.preventDefault();
    openCart();
  }));

  document.getElementById('global-cart-close').addEventListener('click', closeCart);
  document.getElementById('global-cart-backdrop').addEventListener('click', closeCart);
  document.getElementById('global-cart-back').addEventListener('click', () => setCheckoutStep(checkoutStep - 1));
  document.getElementById('global-order-summary').addEventListener('click', e => {
    if (e.target.closest('[data-global-edit-details]')) setCheckoutStep(2);
  });
  document.getElementById('global-cart-next').addEventListener('click', () => {
    if (checkoutStep === 1) setCheckoutStep(2);
    else if (checkoutStep === 2 && detailsValid()) setCheckoutStep(3);
  });
  document.getElementById('global-clear-btn').addEventListener('click', () => {
    if (!confirm('Clear all items from cart?')) return;
    cart = [];
    checkoutStep = 1;
    saveCart();
    renderCart();
  });
  document.getElementById('global-wa-btn').addEventListener('click', openWhatsApp);
  document.getElementById('global-cf-gst').addEventListener('input', validateGST);
  document.getElementById('global-cf-email').addEventListener('input', validateEmailField);
  document.getElementById('global-cf-phone').addEventListener('input', validatePhoneField);
  ['global-cf-name', 'global-cf-company'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => {
      saveCustomerDetails();
      updateCheckoutStep();
    });
  });
  document.addEventListener('keydown', e => {
    if (!document.getElementById('global-cart-drawer').classList.contains('show')) return;
    if (e.key === 'Escape') closeCart();
    if (e.key === 'Tab') trapFocus(e, document.getElementById('global-cart-drawer'));
  });

  restoreCustomerDetails();
  updateBadge();

  function readCart() {
    try { return JSON.parse(localStorage.getItem('sem-cart') || '[]'); }
    catch(e) { return []; }
  }

  function saveCart() {
    try { localStorage.setItem('sem-cart', JSON.stringify(cart)); } catch(e) {}
    updateBadge();
  }

  function readCustomerDetails() {
    try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || '{}'); }
    catch(e) { return {}; }
  }

  function saveCustomerDetails() {
    const details = {
      name: document.getElementById('global-cf-name').value.trim(),
      company: document.getElementById('global-cf-company').value.trim(),
      gst: document.getElementById('global-cf-gst').value.trim(),
      email: document.getElementById('global-cf-email').value.trim(),
      phone: document.getElementById('global-cf-phone').value.trim()
    };
    try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify(details)); } catch(e) {}
  }

  function restoreCustomerDetails() {
    const details = readCustomerDetails();
    const values = {
      'global-cf-name': details.name,
      'global-cf-company': details.company,
      'global-cf-gst': details.gst,
      'global-cf-email': details.email,
      'global-cf-phone': details.phone
    };
    customerFieldIds.forEach(id => {
      const input = document.getElementById(id);
      if (input && values[id]) input.value = values[id];
    });
    validateGST();
    validateEmailField();
    validatePhoneField();
  }

  function updateBadge() {
    if (window.SEMNav && typeof window.SEMNav.updateCartBadges === 'function') {
      window.SEMNav.updateCartBadges(cart);
      return;
    }
    const total = cart.reduce((s, i) => s + (Number(i.qty) || 0), 0);
    document.querySelectorAll('.cart-badge').forEach(badge => {
      badge.textContent = total;
      badge.classList.toggle('show', total > 0);
    });
  }

  function openCart() {
    lastCartTrigger = document.activeElement;
    if (window.SEMNav && typeof window.SEMNav.closeMobileNav === 'function') {
      window.SEMNav.closeMobileNav();
    }
    cart = readCart();
    if (!cart.length) checkoutStep = 1;
    renderCart();
    document.getElementById('global-cart-backdrop').classList.add('show');
    document.getElementById('global-cart-drawer').classList.add('show');
    document.body.style.overflow = 'hidden';
    document.getElementById('global-cart-close').focus();
  }

  function closeCart() {
    document.getElementById('global-cart-backdrop').classList.remove('show');
    document.getElementById('global-cart-drawer').classList.remove('show');
    document.body.style.overflow = '';
    if (lastCartTrigger && typeof lastCartTrigger.focus === 'function') lastCartTrigger.focus();
  }

  function renderCart() {
    const itemsPanel = document.getElementById('global-cart-items');
    const summaryPanel = document.getElementById('global-order-summary');
    const progress = document.getElementById('global-checkout-progress');
    const clearBtn = document.getElementById('global-clear-btn');

    if (!cart.length) {
      itemsPanel.innerHTML = '<div class="global-cart-empty"><div class="global-cart-empty-icon"><span class="ui-icon ui-icon-cart" aria-hidden="true"></span></div><div>Your cart is empty</div><div style="font-size:.75rem;color:#a0aec0;margin-top:4px;">Add products from the catalogue</div><a href="/products/" class="btn btn-primary btn-sm" style="margin-top:8px;">View Products</a></div>';
      summaryPanel.innerHTML = '';
      progress.classList.remove('show');
      clearBtn.classList.remove('show');
      updateCheckoutStep();
      return;
    }

    progress.classList.add('show');
    clearBtn.classList.add('show');
    itemsPanel.innerHTML = cart.map((item, idx) => `
      <div class="global-cart-item">
        <div class="global-cart-item-icon"><span class="ui-icon ui-icon-fan" aria-hidden="true"></span></div>
        <div style="flex:1;min-width:0;">
          <div class="global-cart-item-name">${esc(item.name)}</div>
          <div class="global-cart-item-model">${esc(item.model)}</div>
          <div class="global-cart-item-cat">${esc(item.category)}</div>
          <div class="global-cart-qty-ctrl">
            <button class="global-cart-qty-btn" data-cart-delta="-1" data-cart-index="${idx}">−</button>
            <div class="global-cart-qty-num">${Number(item.qty) || 1}</div>
            <button class="global-cart-qty-btn" data-cart-delta="1" data-cart-index="${idx}">+</button>
          </div>
          <button class="global-cart-remove" data-cart-remove="${idx}"><span class="ui-icon ui-icon-close" aria-hidden="true"></span> Remove</button>
        </div>
      </div>`).join('');

    itemsPanel.querySelectorAll('[data-cart-delta]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cartIndex);
        cart[idx].qty = Math.max(1, (Number(cart[idx].qty) || 1) + Number(btn.dataset.cartDelta));
        saveCart();
        renderCart();
      });
    });
    itemsPanel.querySelectorAll('[data-cart-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        cart.splice(Number(btn.dataset.cartRemove), 1);
        if (!cart.length) checkoutStep = 1;
        saveCart();
        renderCart();
      });
    });

    summaryPanel.innerHTML = buildOrderSummary();
    updateCheckoutStep();
  }

  function setCheckoutStep(step) {
    checkoutStep = Math.max(1, Math.min(3, step));
    if (checkoutStep === 3 && !detailsValid()) checkoutStep = 2;
    updateCheckoutStep();
  }

  function updateCheckoutStep() {
    const hasItems = cart.length > 0;
    const totalItems = cart.reduce((s, i) => s + (Number(i.qty) || 0), 0);
    const valid = detailsValid();
    const summary = document.getElementById('global-cart-summary');
    const actions = document.getElementById('global-cart-actions');
    const backBtn = document.getElementById('global-cart-back');
    const nextBtn = document.getElementById('global-cart-next');
    const waBtn = document.getElementById('global-wa-btn');
    const clearBtn = document.getElementById('global-clear-btn');
    const panels = [
      document.getElementById('global-cart-items'),
      document.getElementById('global-cart-form'),
      document.getElementById('global-order-summary')
    ];

    if (!hasItems) {
      panels.forEach((panel, i) => panel.classList.toggle('show', i === 0));
      summary.textContent = '';
      actions.style.display = 'none';
      waBtn.disabled = true;
      return;
    }

    actions.style.display = 'grid';
    actions.classList.toggle('single', checkoutStep === 1);
    panels.forEach((panel, i) => panel.classList.toggle('show', i === checkoutStep - 1));
    document.querySelectorAll('.global-checkout-step').forEach(stepEl => {
      const stepNo = Number(stepEl.dataset.step);
      stepEl.classList.toggle('active', stepNo === checkoutStep);
      stepEl.classList.toggle('done', stepNo < checkoutStep);
    });

    backBtn.style.display = checkoutStep === 1 ? 'none' : 'block';
    nextBtn.style.display = checkoutStep === 3 ? 'none' : 'block';
    waBtn.style.display = checkoutStep === 3 ? 'flex' : 'none';
    nextBtn.disabled = checkoutStep === 2 && !valid;
    waBtn.disabled = !valid;
    clearBtn.style.display = checkoutStep === 1 ? '' : 'none';

    if (checkoutStep === 1) {
      summary.innerHTML = '<strong>' + cart.length + ' product' + (cart.length > 1 ? 's' : '') + '</strong> · ' + totalItems + ' unit' + (totalItems > 1 ? 's' : '') + ' selected';
    } else if (checkoutStep === 2) {
      summary.textContent = valid ? 'Details verified. Continue to review your order.' : 'Enter valid customer details to continue.';
    } else {
      document.getElementById('global-order-summary').innerHTML = buildOrderSummary();
      summary.innerHTML = '<strong>Review complete summary</strong> before sending the WhatsApp enquiry.';
    }
  }

  function validateGST() {
    const input = document.getElementById('global-cf-gst');
    input.value = input.value.toUpperCase().replace(/[^0-9A-Z]/g, '');
    const ok = isGST(input.value);
    setFieldState('global-cf-gst', 'global-gst-hint', 'global-gst-tick', ok, ok ? 'GST number verified' : input.value.length + ' / 15 characters entered', input.value.length > 0);
    saveCustomerDetails();
    updateCheckoutStep();
  }

  function validateEmailField() {
    const input = document.getElementById('global-cf-email');
    const ok = isEmail(input.value.trim());
    setFieldState('global-cf-email', 'global-email-hint', 'global-email-tick', ok, ok ? 'Email address verified' : 'Use a valid email like name@company.com', input.value.trim().length > 0);
    saveCustomerDetails();
    updateCheckoutStep();
  }

  function validatePhoneField() {
    const input = document.getElementById('global-cf-phone');
    const ok = isPhone(input.value);
    setFieldState('global-cf-phone', 'global-phone-hint', 'global-phone-tick', ok, ok ? 'Phone number verified' : 'Enter a valid 10 digit mobile number', input.value.trim().length > 0);
    saveCustomerDetails();
    updateCheckoutStep();
  }

  function setFieldState(inputId, hintId, tickId, ok, message, touched) {
    const input = document.getElementById(inputId);
    const hint = document.getElementById(hintId);
    const tick = document.getElementById(tickId);
    hint.textContent = message;
    hint.className = 'global-cf-hint' + (ok ? ' ok' : touched ? ' bad' : '');
    input.classList.toggle('valid', ok);
    input.classList.toggle('error', touched && !ok);
    tick.classList.toggle('show', ok);
  }

  function detailsValid() {
    return document.getElementById('global-cf-name').value.trim().length > 1 &&
      document.getElementById('global-cf-company').value.trim().length > 1 &&
      isGST(document.getElementById('global-cf-gst').value.trim()) &&
      isEmail(document.getElementById('global-cf-email').value.trim()) &&
      isPhone(document.getElementById('global-cf-phone').value.trim());
  }

  function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  }

  function isGST(value) {
    return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value);
  }

  function isPhone(value) {
    const digits = value.replace(/\D/g, '');
    return /^[6-9][0-9]{9}$/.test(digits) || /^91[6-9][0-9]{9}$/.test(digits);
  }

  function buildOrderSummary() {
    const name = document.getElementById('global-cf-name').value.trim() || 'Not entered';
    const company = document.getElementById('global-cf-company').value.trim() || 'Not entered';
    const gst = document.getElementById('global-cf-gst').value.trim() || 'Not entered';
    const email = document.getElementById('global-cf-email').value.trim() || 'Not entered';
    const phone = document.getElementById('global-cf-phone').value.trim() || 'Not entered';
    const itemRows = cart.map(item => `
      <div class="global-order-row">
        <div class="global-order-main">
          <div class="global-order-name">${esc(item.name)}</div>
          <div class="global-order-meta">Model: ${esc(item.model)}<br>${esc(item.category)}</div>
        </div>
        <div class="global-order-qty">Qty ${Number(item.qty) || 1}</div>
      </div>`).join('');

    return `
      <div class="global-order-block">
        <div class="global-order-head">Items</div>
        ${itemRows}
      </div>
      <div class="global-order-block">
        <div class="global-order-head">Customer Details <button class="global-summary-edit" type="button" data-global-edit-details>Edit</button></div>
        <div class="global-customer-grid">
          <div><div class="global-customer-label">Name</div><div class="global-customer-value">${esc(name)}</div></div>
          <div><div class="global-customer-label">Company</div><div class="global-customer-value">${esc(company)}</div></div>
          <div><div class="global-customer-label">GST Number</div><div class="global-customer-value">${esc(gst)}</div></div>
          <div><div class="global-customer-label">Email</div><div class="global-customer-value">${esc(email)}</div></div>
          <div><div class="global-customer-label">Phone</div><div class="global-customer-value">${esc(phone)}</div></div>
        </div>
        <div class="global-summary-note">Details are saved on this device for faster future enquiries.</div>
      </div>`;
  }

  function trapFocus(e, container) {
    const focusable = Array.from(container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(el => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function openWhatsApp() {
    if (!cart.length || !detailsValid()) return;
    const name = document.getElementById('global-cf-name').value.trim();
    const company = document.getElementById('global-cf-company').value.trim();
    const gst = document.getElementById('global-cf-gst').value.trim();
    const email = document.getElementById('global-cf-email').value.trim();
    const phone = document.getElementById('global-cf-phone').value.trim();
    const lines = cart.map((item, i) => (i + 1) + '. ' + item.name + '\n   Model: ' + item.model + '\n   Quantity: ' + item.qty).join('\n\n');
    const msg = 'Hello SEM,\n\nI would like to place an enquiry for the following products:\n\n' + lines +
      '\n\n---\nCustomer Details:\nName: ' + name + '\nCompany: ' + company + '\nGST No: ' + gst + '\nEmail: ' + email + '\nPhone: ' + phone +
      '\n\nPlease contact me with pricing and availability.\n\nThank you.';
    window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(msg), '_blank');
  }

  function esc(value) {
    return String(value || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
})();

// ── PRODUCT GRID BUILDER (/products/) ─────────────────────
function buildProductGrid() {
  const grid = document.getElementById('product-grid');
  if (!grid || typeof SEM_PRODUCTS === 'undefined') return;

  grid.innerHTML = SEM_PRODUCTS.map(p => {
    const cnt = p.specs ? p.specs.length : 0;
    return `
    <div class="product-card" data-product-id="${p.id}" data-cat="${p.category}">
      <div class="product-card-image">
        ${productCardFallback(p.category)}
      </div>
      <div class="product-card-body">
        <div class="product-card-cat">${p.category}</div>
        <div class="product-card-name">${p.name}</div>
        <div class="product-card-models">${p.models.join(' · ')}</div>
        <div class="product-card-footer">
          <span class="product-card-count">${cnt > 0 ? cnt + ' model variants' : 'Custom specs'}</span>
          <span class="product-card-arrow">→</span>
        </div>
      </div>
    </div>`;
  }).join('');

  // Re-observe new cards for stagger
  document.querySelectorAll('.product-card').forEach((c, i) => {
    c.style.transitionDelay = Math.min(i * 0.04, 0.4) + 's';
    revealObs.observe(c);
  });
}

function productCardFallback(category) {
  const label = escHtml(category || 'Product');
  const key = String(category || '').toLowerCase();
  let svg;
  if (key.includes('motor')) {
    svg = '<svg viewBox="0 0 80 80" fill="none"><rect x="18" y="27" width="38" height="26" rx="6" stroke="currentColor" stroke-width="2.4"/><path d="M56 34h8v12h-8M18 34h-6v12h6M25 22h24M25 58h24" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M27 32h20M27 38h20M27 44h20M27 50h20" stroke="currentColor" stroke-width="1.4" opacity=".55"/></svg>';
  } else if (key.includes('axial')) {
    svg = '<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="27" stroke="currentColor" stroke-width="2.4"/><circle cx="40" cy="40" r="8" stroke="currentColor" stroke-width="2.4"/><path d="M41 31c9-13 22-5 13 6-4 5-10 4-13 3M49 43c15 2 16 17 2 16-6 0-9-6-10-10M35 47c-7 13-21 7-14-6 3-5 9-6 13-4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M40 13v8M40 59v8M13 40h8M59 40h8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".65"/></svg>';
  } else if (key.includes('special')) {
    svg = '<svg viewBox="0 0 80 80" fill="none"><path d="M19 50h42M23 50V29h34v21M29 29v-7h22v7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M29 38h22M29 44h22M22 57h36" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".58"/><circle cx="29" cy="58" r="3" fill="currentColor" opacity=".35"/><circle cx="51" cy="58" r="3" fill="currentColor" opacity=".35"/></svg>';
  } else {
    svg = '<svg viewBox="0 0 80 80" fill="none"><path d="M21 45c0-13 9-24 23-24h10v38H44c-14 0-23-11-23-24Z" stroke="currentColor" stroke-width="2.4"/><path d="M54 29h8M54 51h8M25 35h20M25 41h20M25 47h20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".62"/><circle cx="45" cy="40" r="7" stroke="currentColor" stroke-width="2"/></svg>';
  }
  return '<div class="product-card-fallback">' + svg + '<span>' + label + '</span></div>';
}

if (document.getElementById('product-grid')) {
  document.addEventListener('DOMContentLoaded', buildProductGrid);
}

// ── POPULAR PRODUCTS CAROUSEL (/) ────────────────────
(function initPopularProducts() {
  const track = document.getElementById('popular-products-track');
  if (!track || typeof SEM_PRODUCTS === 'undefined') return;

  const popularIds = [
    'double-inlet-133',
    'single-inlet-forward-curved',
    'axial-fan-press-fit',
    'cross-flow-fan',
    'fume-extractor',
    'plug-fans'
  ];

  // Home-page labels that cover a wider range than the single product entry
  const popularOverrides = {
    'double-inlet-133': { name: 'Double Inlet Forward Curved Impeller — 133 to 285 Series', models: ['SDB 133', 'SDB 140', 'SDB 150', 'SDB 180', 'SDB 200', 'SDB 255'] }
  };

  const products = popularIds.map(id => getProductById(id)).filter(Boolean)
    .map(product => Object.assign({}, product, popularOverrides[product.id] || {}));
  track.innerHTML = products.map(product => popularCard(product, false)).join('') +
    products.map(product => popularCard(product, true)).join('');

  const isMobile = window.matchMedia('(max-width: 768px)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rafId = null;
  let lastTs = 0;
  let paused = reducedMotion || isMobile;
  const speed = 34;

  if (!reducedMotion && !isMobile) rafId = window.requestAnimationFrame(tick);
  track.addEventListener('mouseenter', pause);
  track.addEventListener('mouseleave', resume);
  track.addEventListener('focusin', pause);
  track.addEventListener('focusout', resume);
  track.addEventListener('scroll', normalizeLoop, { passive: true });
  track.addEventListener('error', function(event) {
    const img = event.target;
    if (!img || img.tagName !== 'IMG' || !img.dataset.originalSrc || img.dataset.fallbackLoaded === 'true') return;
    img.dataset.fallbackLoaded = 'true';
    img.src = img.dataset.originalSrc;
  }, true);

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    const delta = ts - lastTs;
    lastTs = ts;

    if (!paused) {
      const loopStart = track.children[products.length] ? track.children[products.length].offsetLeft : track.scrollWidth / 2;
      track.scrollLeft += (speed * delta) / 1000;
      if (track.scrollLeft >= loopStart) track.scrollLeft -= loopStart;
    }
    rafId = window.requestAnimationFrame(tick);
  }

  function normalizeLoop() {
    const loopStart = track.children[products.length] ? track.children[products.length].offsetLeft : track.scrollWidth / 2;
    if (track.scrollLeft >= loopStart) track.scrollLeft -= loopStart;
  }

  function pause() {
    paused = true;
  }

  function resume() {
    if (reducedMotion || isMobile) return;
    paused = false;
    lastTs = 0;
    if (!rafId) rafId = window.requestAnimationFrame(tick);
  }

  function popularCard(product, duplicate) {
    const originalImage = product.images && product.images[0] ? product.images[0] : '';
    const image = originalImage
      ? `<img src="${escHtml(productCutoutImage(originalImage, product.id))}" data-original-src="${escHtml(originalImage)}" alt="${escHtml(product.name)}" loading="lazy" decoding="async">`
      : productCardFallback(product.category);
    const tags = (product.applications || []).slice(0, 3).map(app => `<span class="usage-result-tag">${escHtml(app)}</span>`).join('');
    const models = (product.models || []).slice(0, 4).join(' · ') + ((product.models || []).length > 4 ? ' · ...' : '');
    return `
      <a class="usage-result-card popular-card" href="/products/${encodeURIComponent(product.id)}/"${duplicate ? ' aria-hidden="true" tabindex="-1"' : ''} aria-label="View the full page for ${escHtml(product.name)}">
        <div class="usage-result-image">${image}</div>
        <div class="usage-result-body">
          <div class="usage-result-cat">${escHtml(product.category)}</div>
          <div class="usage-result-name">${escHtml(product.name)}</div>
          <div class="usage-result-models">${escHtml(models)}</div>
          <div class="usage-result-tags">${tags}</div>
        </div>
      </a>`;
  }

  function escHtml(value) {
    return String(value || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }

  function productCutoutImage(src, productId) {
    const originalImageIds = new Set([
      'single-inlet-backward-curved',
      'portable-blower-inflatables',
      'single-inlet-external-motor',
      'heavy-duty-centrifugal-blower',
      'inline-duct-fan'
    ]);
    if (originalImageIds.has(productId)) return src;
    const file = String(src || '').split('/').pop();
    if (!file) return src;
    return '/images/products/transparent/' + file.replace(/\.[^.]+$/, '.png') + '?v=cutout-4';
  }
})();

// ── VIDEO PERFORMANCE MODE ───────────────────────────────────
(function initVideoPerformanceMode() {
  const isMobile = window.matchMedia('(max-width: 768px)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isMobile) document.body.classList.add('mobile-performance');

  const heroVideo = document.getElementById('hero-video');
  if (heroVideo) {
    const heroFallback = document.getElementById('hero-placeholder');
    if (heroFallback) heroFallback.style.display = 'none';
    heroVideo.addEventListener('loadeddata', () => {
      if (heroFallback) heroFallback.style.display = 'none';
    }, { once: true });
    heroVideo.addEventListener('error', () => {
      if (heroFallback) heroFallback.style.display = 'flex';
    }, { once: true });
    heroVideo.preload = isMobile || reducedMotion ? 'metadata' : 'auto';
    const heroObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && !reducedMotion) heroVideo.play().catch(() => {});
        else heroVideo.pause();
      });
    }, { threshold: 0.2 });
    heroObserver.observe(heroVideo);
  }

  const appVideos = [...document.querySelectorAll('.video-grid video')];
  appVideos.forEach(video => {
    video.removeAttribute('autoplay');
    video.preload = 'none';
    video.pause();
  });

  if (!appVideos.length) return;
  const loadVideo = video => {
    if (!video.dataset.src || video.src) return;
    video.src = video.dataset.src;
    video.load();
  };

  const videoObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const video = entry.target;
      if (entry.isIntersecting) {
        loadVideo(video);
        if (!reducedMotion) video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }, { threshold: 0.3, rootMargin: '160px 0px' });

  appVideos.forEach(video => videoObserver.observe(video));
})();

// ── USAGE / APPLICATION SEARCH (/) ───────────────────
(function initUsageSearch() {
  const input = document.getElementById('usage-search-input');
  const results = document.getElementById('usage-results');
  const status = document.getElementById('usage-search-status');
  const chips = document.getElementById('usage-search-chips');
  const clearBtn = document.getElementById('usage-search-clear');
  if (!input || !results || typeof SEM_PRODUCTS === 'undefined') return;

  const aliases = {
    ac: 'air conditioning',
    ahu: 'air handling units',
    hvac: 'hvac air conditioning ventilation',
    vfd: 'variable frequency drives',
    kitchen: 'kitchen ventilation exhaust',
    bathroom: 'bathroom exhaust inline ventilation',
    fumes: 'fume extraction welding fume removal chemical fume extraction',
    cooling: 'industrial cooling electronic cooling motor cooling condenser cooling forced cooling',
    duct: 'duct booster inline ventilation',
    railway: 'indian railways railway'
  };

  const popularApps = [
    'HVAC',
    'Air Conditioning',
    'Plastic Extrusion',
    'Forced Motor Cooling',
    'Fume Extraction',
    'Inline Ventilation',
    'Condenser Cooling',
    'Industrial Ventilation'
  ];

  if (chips) {
    chips.innerHTML = popularApps.map(app => `<button class="usage-search-chip" type="button" data-usage="${escHtml(app)}">${escHtml(app)}</button>`).join('');
    chips.addEventListener('click', e => {
      const chip = e.target.closest('[data-usage]');
      if (!chip) return;
      input.value = chip.dataset.usage;
      input.focus();
      render(input.value);
    });
  }

  input.addEventListener('input', () => render(input.value));
  results.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('[data-product-id]');
    if (!card) return;
    e.preventDefault();
    openModal(card.dataset.productId);
  });
  clearBtn && clearBtn.addEventListener('click', () => {
    input.value = '';
    input.focus();
    render('');
  });

  render('');

  function render(value) {
    const query = normalize(value);
    if (clearBtn) clearBtn.classList.toggle('show', Boolean(query));

    if (!query) {
      const starters = scoreProducts('hvac').slice(0, 4);
      results.innerHTML = starters.map(item => resultCard(item.product, item.matches)).join('');
      if (status) status.textContent = 'Popular matches for common industrial applications.';
      return;
    }

    const matches = scoreProducts(query).slice(0, 8);
    if (status) status.textContent = matches.length
      ? matches.length + ' product ' + (matches.length === 1 ? 'match' : 'matches') + ' for "' + value.trim() + '".'
      : 'No direct match found for "' + value.trim() + '".';

    results.innerHTML = matches.length
      ? matches.map(item => resultCard(item.product, item.matches)).join('')
      : '<div class="usage-no-results">Try another application such as HVAC, air conditioning, motor cooling, fume extraction, plastic extrusion, or inline ventilation.</div>';
  }

  function scoreProducts(query) {
    const expanded = expandQuery(query);
    const words = expanded.split(' ').filter(Boolean);

    return SEM_PRODUCTS.map(product => {
      const apps = product.applications || [];
      const appText = normalize(apps.join(' '));
      const nameText = normalize(product.name);
      const categoryText = normalize(product.category);
      const modelText = normalize((product.models || []).join(' '));
      const descriptionText = normalize(product.description || '');
      const haystack = [appText, nameText, categoryText, modelText, descriptionText].join(' ');
      let score = 0;

      if (appText.includes(query)) score += 90;
      if (appText.includes(expanded)) score += 80;
      if (nameText.includes(query)) score += 45;
      if (categoryText.includes(query)) score += 30;
      if (modelText.includes(query)) score += 25;
      if (descriptionText.includes(query)) score += 18;

      words.forEach(word => {
        if (word.length < 2) return;
        if (appText.includes(word)) score += 12;
        else if (haystack.includes(word)) score += 4;
      });

      const matchingApps = apps.filter(app => {
        const n = normalize(app);
        return n.includes(query) || words.some(word => word.length > 2 && n.includes(word));
      });

      return { product, score, matches: matchingApps.length ? matchingApps : apps.slice(0, 3) };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name));
  }

  function resultCard(product, matches) {
    const image = product.images && product.images[0]
      ? `<img src="${escHtml(product.images[0])}" alt="${escHtml(product.name)}" loading="lazy" decoding="async">`
      : productCardFallback(product.category);
    const models = (product.models || []).slice(0, 4).join(' · ') + ((product.models || []).length > 4 ? ' · ...' : '');
    const tags = (matches || []).slice(0, 3).map(app => `<span class="usage-result-tag">${escHtml(app)}</span>`).join('');

    return `
      <article class="usage-result-card" data-product-id="${escHtml(product.id)}" tabindex="0" role="button" aria-label="View ${escHtml(product.name)} specifications">
        <div class="usage-result-image">${image}</div>
        <div class="usage-result-body">
          <div class="usage-result-cat">${escHtml(product.category)}</div>
          <div class="usage-result-name">${escHtml(product.name)}</div>
          <div class="usage-result-models">${escHtml(models)}</div>
          <div class="usage-result-tags">${tags}</div>
        </div>
      </article>`;
  }

  function expandQuery(value) {
    const clean = normalize(value);
    const aliasText = clean.split(' ').map(word => aliases[word] || '').filter(Boolean).join(' ');
    return normalize([clean, aliasText].filter(Boolean).join(' '));
  }

  function normalize(value) {
    return String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function escHtml(value) {
    return String(value || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
})();
