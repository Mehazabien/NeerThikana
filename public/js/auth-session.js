/**
 * NeerThikana - Server-Verified Session Guard, CSRF Helper, Role-Based Nav & XSS Helpers
 * Never trusts localStorage for authentication or roles.
 */
(function () {
  const DEFAULT_PROP_IMG = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80';

  // Mark auth UI as loading immediately to avoid flashing wrong Login/Logout state
  document.documentElement.classList.add('auth-loading');

  // Purge any legacy fake tokens from localStorage
  try {
    localStorage.removeItem('neerthikana_token');
    localStorage.removeItem('neerthikana_user');
  } catch (e) {}

  // ==========================================================================
  // Safe DOM / XSS / URL Helpers
  // ==========================================================================
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url, fallback = DEFAULT_PROP_IMG) {
    if (typeof url !== 'string') return fallback;
    const t = url.trim();
    if (!t || /[\x00-\x1f\x7f]/.test(t)) return fallback;
    if (t.startsWith('/') && !t.startsWith('//')) return t;
    try {
      const parsed = new URL(t, window.location.origin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
      return fallback;
    } catch {
      return fallback;
    }
  }

  function getCookie(name) {
    const cookies = document.cookie ? document.cookie.split(';') : [];
    for (let i = 0; i < cookies.length; i++) {
      const idx = cookies[i].indexOf('=');
      if (idx === -1) continue;
      const k = cookies[i].slice(0, idx).trim();
      if (k === name) {
        return decodeURIComponent(cookies[i].slice(idx + 1).trim());
      }
    }
    return '';
  }

  function bindImageFallbacks(root) {
    const scope = root || document;
    scope.querySelectorAll('img[data-fallback]').forEach((img) => {
      if (img.dataset.fallbackBound === '1') return;
      img.dataset.fallbackBound = '1';
      img.addEventListener('error', function onErr() {
        img.removeEventListener('error', onErr);
        const fb = img.getAttribute('data-fallback') || DEFAULT_PROP_IMG;
        img.src = safeUrl(fb, DEFAULT_PROP_IMG);
      });
    });
  }

  window.NeerSafe = {
    escapeHtml,
    safeUrl,
    bindImageFallbacks,
    DEFAULT_PROP_IMG
  };

  // Shared UI badge helpers (single source of truth across cards, map, and details)
  function renderRealityBadge(score, reviewCount, isOverlay = true) {
    const posClass = isOverlay ? 'reality-badge-overlay' : 'reality-badge-inline';
    const count = Number(reviewCount || 0);
    if (score === null || score === undefined || isNaN(Number(score)) || count <= 0) {
      return `<span class="reality-badge reality-badge-none ${posClass}" title="No reviews submitted yet for this listing">No Reality Score yet</span>`;
    }
    const num = Number(score);
    const tier = num >= 4.0 ? 'reality-green' : (num >= 3.0 ? 'reality-amber' : 'reality-red');
    const reviewLabel = count === 1 ? '1 review' : `${count} reviews`;
    return `<span class="reality-badge ${tier} ${posClass}" title="Reality Score: avg of 5 living-condition categories (${num.toFixed(1)}/5 across ${reviewLabel})">🛡️ Reality ${num.toFixed(1)}/5 · ${reviewLabel}</span>`;
  }

  function renderVerificationBadge(verification) {
    const isVerified = Boolean(verification && verification.status === 'verified');
    if (isVerified) {
      return '<span class="verification-pill verification-pill-verified">✓ Verified Listing</span>';
    }
    return '<span class="verification-pill verification-pill-pending">Verification pending</span>';
  }

  window.NeerUI = {
    renderRealityBadge,
    renderVerificationBadge
  };

  // ==========================================================================
  // Automatic CSRF Header Injection for Same-Origin State-Changing fetch()
  // ==========================================================================
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const opts = init ? Object.assign({}, init) : {};
    const method = (opts.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const urlStr = typeof input === 'string' ? input : (input instanceof Request ? input.url : '');
    const isSameOrigin = !urlStr || urlStr.startsWith('/') || urlStr.startsWith(window.location.origin);

    if (isSameOrigin) {
      if (!opts.credentials) opts.credentials = 'same-origin';
      if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        const csrfToken = getCookie('nt_csrf');
        if (csrfToken) {
          const headers = new Headers(opts.headers || (input instanceof Request ? input.headers : undefined));
          if (!headers.has('X-CSRF-Token')) {
            headers.set('X-CSRF-Token', csrfToken);
          }
          opts.headers = headers;
        }
      }
    }

    return nativeFetch(input, opts);
  };

  // ==========================================================================
  // Server-Verified Session State
  // ==========================================================================
  let cachedSession = null;
  let sessionPromise = null;

  function fetchSession() {
    if (!sessionPromise) {
      sessionPromise = nativeFetch('/api/auth/me', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store'
      })
        .then(r => r.json())
        .then(data => {
          cachedSession = {
            authenticated: Boolean(data && data.authenticated && data.user),
            user: (data && data.user) || null,
            capabilities: (data && data.capabilities) || {
              sms_otp_enabled: false,
              demo_accounts_enabled: true,
              admin_login_configured: false
            }
          };
          return cachedSession;
        })
        .catch(() => {
          cachedSession = {
            authenticated: false,
            user: null,
            capabilities: {
              sms_otp_enabled: false,
              demo_accounts_enabled: true,
              admin_login_configured: false
            }
          };
          return cachedSession;
        });
    }
    return sessionPromise;
  }

  async function logoutUser(redirectUrl = '/login') {
    try {
      await window.fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {}
    cachedSession = { authenticated: false, user: null, capabilities: (cachedSession && cachedSession.capabilities) || {} };
    sessionPromise = null;
    window.location.href = redirectUrl;
  }

  function applyRoleNavigation(user) {
    const isAdmin = Boolean(user && user.role === 'admin' && !user.is_demo);
    const isLandlordOrAdmin = Boolean(user && (user.role === 'landlord' || isAdmin));

    // Toggle Admin nav links
    document.querySelectorAll('a[href="/admin"], a[href="/admin.html"]').forEach((link) => {
      const container = link.closest('li') || link;
      if (isAdmin) {
        container.hidden = false;
        container.style.display = '';
      } else {
        container.hidden = true;
        container.style.display = 'none';
      }
    });

    // Toggle Landlord Inventory / Post Property links
    document.querySelectorAll('a[href="/inventory"], a[href="/inventory.html"], a[href="/post-property"], a[href="/property-form.html"]').forEach((link) => {
      const container = link.closest('li') || link;
      if (isLandlordOrAdmin) {
        container.hidden = false;
        container.style.display = '';
      } else {
        container.hidden = true;
        container.style.display = 'none';
      }
    });
  }

  function updateHeaderLoginControl(user) {
    const navLoginBtn = document.getElementById('nav-login-btn');
    if (!navLoginBtn) return;

    if (user) {
      const firstName = String(user.full_name || 'Account').split(' ')[0];
      navLoginBtn.textContent = '';
      const iconSpan = document.createElement('span');
      iconSpan.textContent = '🚪';
      navLoginBtn.appendChild(iconSpan);
      navLoginBtn.appendChild(document.createTextNode(` Logout (${firstName})`));
      navLoginBtn.href = '#logout';
      navLoginBtn.title = `Signed in as ${user.full_name || 'User'} (${user.role}) — Click to Logout`;
      navLoginBtn.classList.remove('active');
      navLoginBtn.style.color = 'var(--color-accent)';
      navLoginBtn.style.fontWeight = '700';
      navLoginBtn.onclick = (e) => {
        e.preventDefault();
        const isGated = document.querySelector('script[data-require-auth="true"]') !== null;
        logoutUser(isGated ? '/login' : '/');
      };
    }

    if (user) {
      document.querySelectorAll('.cta-explore-auth').forEach((btn) => {
        btn.href = '/search';
        btn.textContent = '';
        const sp = document.createElement('span');
        sp.textContent = '🔍';
        btn.appendChild(sp);
        btn.appendChild(document.createTextNode(' Explore Homes Now'));
      });
    }
  }

  // Expose NeerAuth API
  window.NeerAuth = {
    getSession: fetchSession,
    getSessionUser: function () { return cachedSession ? cachedSession.user : null; },
    isLoggedIn: function () { return Boolean(cachedSession && cachedSession.authenticated); },
    logout: logoutUser,
    refreshSession: function () {
      sessionPromise = null;
      return fetchSession();
    },
    getCsrfToken: function () { return getCookie('nt_csrf'); }
  };

  // Capture require-auth attribute immediately
  const currentScript = document.currentScript;
  const requireAuth = currentScript && currentScript.getAttribute('data-require-auth') === 'true';

  document.addEventListener('DOMContentLoaded', async () => {
    // Wire print buttons (CSP-safe replacement for onclick="window.print()")
    document.querySelectorAll('[data-action="print"]').forEach((btn) => {
      btn.addEventListener('click', () => window.print());
    });

    // Wire mobile toggle if not already wired
    const mobileToggle = document.getElementById('mobile-toggle');
    const navMenu = document.getElementById('nav-menu');
    if (mobileToggle && navMenu && mobileToggle.dataset.bound !== '1') {
      mobileToggle.dataset.bound = '1';
      mobileToggle.addEventListener('click', () => navMenu.classList.toggle('nav-open'));
    }

    // Apply safe hidden state immediately before awaiting /api/auth/me
    applyRoleNavigation(null);

    const session = await fetchSession();
    if (requireAuth && !session.authenticated) {
      const target = encodeURIComponent(window.location.pathname + window.location.search);
      const msg = encodeURIComponent('Please login to explore homes');
      window.location.replace(`/login?msg=${msg}&redirect=${target}`);
      return;
    }

    applyRoleNavigation(session.user);
    updateHeaderLoginControl(session.user);
    bindImageFallbacks(document);
    document.documentElement.classList.remove('auth-loading');

    // Emit event for page scripts that depend on verified server user
    window.dispatchEvent(new CustomEvent('neer:session-ready', { detail: session }));
  });
})();
