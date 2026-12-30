/**
 * NeerThikana - Secure Login Client Script
 * - Isolated Demo Tenant & Demo Landlord accounts (never admin, never real user records)
 * - Real SMS OTP login only when server reports sms_otp_enabled === true (no on-screen OTP!)
 * - Environment-configured Administrator login (email + password, verified server-side)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const loginCard = document.getElementById('login-card');
  const alreadyLoggedCard = document.getElementById('already-logged-card');
  const authAlert = document.getElementById('auth-alert');
  const logoutBtn = document.getElementById('logout-btn');
  const signedInActions = document.getElementById('signed-in-actions');

  const demoSection = document.getElementById('demo-login-section');
  const demoTenantBtn = document.getElementById('demo-tenant-btn');
  const demoLandlordBtn = document.getElementById('demo-landlord-btn');

  const otpSection = document.getElementById('sms-otp-section');
  const otpDisabledBanner = document.getElementById('sms-otp-disabled');
  const otpSendForm = document.getElementById('otp-send-form');
  const otpVerifyForm = document.getElementById('otp-verify-form');
  const otpPhoneInput = document.getElementById('otp-phone-input');
  const otpCodeInput = document.getElementById('otp-code-input');
  const otpSendBtn = document.getElementById('otp-send-btn');
  const otpVerifyBtn = document.getElementById('otp-verify-btn');
  const otpEditPhoneBtn = document.getElementById('otp-edit-phone-btn');

  const adminToggleBtn = document.getElementById('admin-toggle-btn');
  const adminForm = document.getElementById('admin-login-form');
  const adminEmailInput = document.getElementById('admin-email-input');
  const adminPasswordInput = document.getElementById('admin-password-input');
  const adminLoginBtn = document.getElementById('admin-login-btn');
  const adminNotConfigured = document.getElementById('admin-not-configured');

  const urlParams = new URLSearchParams(window.location.search);
  const promptMsg = urlParams.get('msg');
  const rawRedirect = urlParams.get('redirect');
  const safeRedirect = (rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.includes('\\'))
    ? rawRedirect
    : null;

  let pendingOtpPhone = '';

  function showAlert(msg, type = 'info') {
    if (!authAlert) return;
    authAlert.style.display = 'block';
    if (type === 'error') {
      authAlert.style.background = '#fee2e2';
      authAlert.style.color = '#991b1b';
      authAlert.style.border = '1px solid #fca5a5';
    } else if (type === 'success') {
      authAlert.style.background = '#dcfce7';
      authAlert.style.color = '#166534';
      authAlert.style.border = '1px solid #86efac';
    } else {
      authAlert.style.background = '#eff6ff';
      authAlert.style.color = '#1e40af';
      authAlert.style.border = '1px solid #bfdbfe';
    }
    authAlert.textContent = msg;
  }

  function renderSignedIn(user) {
    if (!loginCard || !alreadyLoggedCard) return;
    loginCard.style.display = 'none';
    alreadyLoggedCard.style.display = 'block';

    document.getElementById('user-display-name').textContent = user.full_name || 'User';
    document.getElementById('user-display-contact').textContent = user.phone || user.email || '';
    const roleLabel = user.is_demo ? `${user.role} (Isolated Demo)` : user.role;
    document.getElementById('user-display-role').textContent = roleLabel;
    document.getElementById('user-display-plan').textContent = user.subscription_plan || 'Free Starter';

    if (signedInActions) {
      signedInActions.textContent = '';
      const primaryLink = document.createElement('a');
      primaryLink.className = 'btn btn-primary';
      primaryLink.style.padding = '10px 18px';
      if (user.role === 'admin' && !user.is_demo) {
        primaryLink.href = '/admin';
        primaryLink.textContent = 'Admin Portal';
      } else if (user.role === 'landlord') {
        primaryLink.href = '/inventory';
        primaryLink.textContent = 'My Inventory';
      } else {
        primaryLink.href = '/search';
        primaryLink.textContent = 'Explore Homes';
      }
      signedInActions.appendChild(primaryLink);
    }
  }

  function postLoginRedirect(user) {
    if (safeRedirect) {
      // Avoid redirecting non-admins back into /admin
      if (safeRedirect.startsWith('/admin') && !(user.role === 'admin' && !user.is_demo)) {
        window.location.href = user.role === 'landlord' ? '/inventory' : '/search';
        return;
      }
      window.location.href = safeRedirect;
      return;
    }
    if (user.role === 'admin' && !user.is_demo) {
      window.location.href = '/admin';
    } else if (user.role === 'landlord') {
      window.location.href = '/inventory';
    } else {
      window.location.href = '/search';
    }
  }

  // Load server-verified session & auth capabilities
  const session = await window.NeerAuth.getSession();
  const caps = session.capabilities || {};

  if (session.authenticated && session.user) {
    renderSignedIn(session.user);
  } else if (promptMsg) {
    showAlert(promptMsg, 'info');
  }

  if (demoSection) {
    demoSection.style.display = caps.demo_accounts_enabled ? 'block' : 'none';
  }
  if (otpSection && otpDisabledBanner) {
    if (caps.sms_otp_enabled) {
      otpSection.style.display = 'block';
      otpDisabledBanner.style.display = 'none';
    } else {
      otpSection.style.display = 'none';
      otpDisabledBanner.style.display = 'block';
    }
  }
  if (adminNotConfigured) {
    adminNotConfigured.style.display = caps.admin_login_configured ? 'none' : 'block';
  }

  // Logout
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => window.NeerAuth.logout('/login'));
  }

  // Isolated Demo Login
  async function handleDemoLogin(account) {
    try {
      showAlert(`Signing in to isolated Demo ${account === 'landlord' ? 'Landlord' : 'Tenant'} account...`, 'info');
      const res = await fetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account })
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        showAlert(`Signed in as ${data.user.full_name}. Redirecting...`, 'success');
        setTimeout(() => postLoginRedirect(data.user), 400);
      } else {
        showAlert(data.message || 'Unable to sign in to demo account.', 'error');
      }
    } catch {
      showAlert('Network error while signing in.', 'error');
    }
  }

  if (demoTenantBtn) {
    demoTenantBtn.addEventListener('click', () => handleDemoLogin('tenant'));
  }
  if (demoLandlordBtn) {
    demoLandlordBtn.addEventListener('click', () => handleDemoLogin('landlord'));
  }

  // Real SMS OTP (only active when server SMS provider is configured)
  if (otpSendForm) {
    otpSendForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      pendingOtpPhone = otpPhoneInput.value.trim().replace(/\D/g, '');
      otpSendBtn.disabled = true;
      try {
        const res = await fetch('/api/auth/send-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: pendingOtpPhone })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          otpSendForm.style.display = 'none';
          otpVerifyForm.style.display = 'block';
          showAlert(data.message || 'Verification code sent via SMS.', 'success');
          if (otpCodeInput) otpCodeInput.focus();
        } else {
          showAlert(data.message || 'Unable to send verification code.', 'error');
        }
      } catch {
        showAlert('Network error requesting verification code.', 'error');
      } finally {
        otpSendBtn.disabled = false;
      }
    });
  }

  if (otpEditPhoneBtn) {
    otpEditPhoneBtn.addEventListener('click', () => {
      otpVerifyForm.style.display = 'none';
      otpSendForm.style.display = 'block';
    });
  }

  if (otpVerifyForm) {
    otpVerifyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = (otpCodeInput.value || '').trim().replace(/\D/g, '');
      const selectedType = (document.querySelector('input[name="signup_account_type"]:checked') || {}).value || 'tenant';
      otpVerifyBtn.disabled = true;
      try {
        const res = await fetch('/api/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: pendingOtpPhone, otp: code, account_type: selectedType })
        });
        const data = await res.json();
        if (res.ok && data.success && data.user) {
          showAlert('Signed in successfully. Redirecting...', 'success');
          setTimeout(() => postLoginRedirect(data.user), 400);
        } else {
          showAlert(data.message || 'Invalid or expired verification code.', 'error');
        }
      } catch {
        showAlert('Network error verifying code.', 'error');
      } finally {
        otpVerifyBtn.disabled = false;
      }
    });
  }

  // Toggle Admin Sign-In Form
  if (adminToggleBtn && adminForm) {
    adminToggleBtn.addEventListener('click', () => {
      const hidden = adminForm.style.display === 'none';
      adminForm.style.display = hidden ? 'block' : 'none';
    });
  }

  // Admin Login (env-configured email + scrypt-hashed password)
  if (adminForm) {
    adminForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      adminLoginBtn.disabled = true;
      try {
        const res = await fetch('/api/auth/admin-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: adminEmailInput.value.trim(),
            password: adminPasswordInput.value
          })
        });
        const data = await res.json();
        if (res.ok && data.success && data.user) {
          adminPasswordInput.value = '';
          showAlert('Signed in successfully. Redirecting...', 'success');
          setTimeout(() => postLoginRedirect(data.user), 400);
        } else {
          showAlert(data.message || 'Invalid email or password.', 'error');
        }
      } catch {
        showAlert('Network error during sign-in.', 'error');
      } finally {
        adminLoginBtn.disabled = false;
      }
    });
  }
});
