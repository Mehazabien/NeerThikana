/**
 * NeerThikana - Shared Demo OTP Session Guard & Header Logout Control
 * Uses localStorage ('neerthikana_token' & 'neerthikana_user') created by Demo OTP Login.
 */
(function () {
  function getSessionUser() {
    try {
      const token = localStorage.getItem('neerthikana_token');
      const rawUser = localStorage.getItem('neerthikana_user');
      if (!token || !rawUser) return null;
      const user = JSON.parse(rawUser);
      if (!user || typeof user !== 'object') return null;
      return user;
    } catch (e) {
      return null;
    }
  }

  function logoutUser(redirectUrl = '/login') {
    localStorage.removeItem('neerthikana_token');
    localStorage.removeItem('neerthikana_user');
    window.location.href = redirectUrl;
  }

  // Immediate synchronous gate check if script tag has data-require-auth="true"
  const currentScript = document.currentScript;
  const requireAuth = currentScript && currentScript.getAttribute('data-require-auth') === 'true';

  if (requireAuth && !getSessionUser()) {
    const target = encodeURIComponent(window.location.pathname + window.location.search);
    const msg = encodeURIComponent('Please login to explore homes');
    window.location.replace(`/login?msg=${msg}&redirect=${target}`);
  }

  // Expose globally for other scripts
  window.NeerAuth = {
    getSessionUser,
    isLoggedIn: function () { return !!getSessionUser(); },
    logout: logoutUser
  };

  // Update Header Login / Logout button & Landing Page CTAs once DOM is ready
  document.addEventListener('DOMContentLoaded', () => {
    const user = getSessionUser();
    const navLoginBtn = document.getElementById('nav-login-btn');

    if (navLoginBtn && user) {
      const firstName = (user.full_name || 'Account').split(' ')[0];
      navLoginBtn.innerHTML = `<span>🚪</span> Logout (${firstName})`;
      navLoginBtn.href = '#logout';
      navLoginBtn.title = `Signed in as ${user.full_name || user.phone} — Click to Logout`;
      navLoginBtn.classList.remove('active');
      navLoginBtn.style.color = 'var(--color-accent)';
      navLoginBtn.style.fontWeight = '700';
      navLoginBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const isGated = document.querySelector('script[data-require-auth="true"]') !== null;
        logoutUser(isGated ? '/login' : '/');
      });
    }

    // Update landing homepage CTAs if user is already logged in
    if (user) {
      document.querySelectorAll('.cta-explore-auth').forEach(btn => {
        btn.href = '/search';
        btn.innerHTML = `<span>🔍</span> Explore Homes Now`;
      });
    }
  });
})();
