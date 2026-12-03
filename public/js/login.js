/**
 * NeerThikana - Demo Phone OTP Login JS
 */

document.addEventListener('DOMContentLoaded', () => {
  const step1Form = document.getElementById('step1-form');
  const step2Form = document.getElementById('step2-form');
  const loginCard = document.getElementById('login-card');
  const alreadyLoggedCard = document.getElementById('already-logged-card');
  const phoneInput = document.getElementById('phone-input');
  const sendOtpBtn = document.getElementById('send-otp-btn');
  const verifyOtpBtn = document.getElementById('verify-otp-btn');
  const authAlert = document.getElementById('auth-alert');
  const step2PhoneLabel = document.getElementById('step2-phone-label');
  const demoCodeDisplay = document.getElementById('demo-code-display');
  const autofillOtpBtn = document.getElementById('autofill-otp-btn');
  const editPhoneBtn = document.getElementById('edit-phone-btn');
  const resendBtn = document.getElementById('resend-btn');
  const logoutBtn = document.getElementById('logout-btn');

  const digitInputs = [
    document.getElementById('d1'),
    document.getElementById('d2'),
    document.getElementById('d3'),
    document.getElementById('d4'),
    document.getElementById('d5'),
    document.getElementById('d6')
  ];

  let currentPhone = '';
  let currentDemoOtp = '123456';

  // Read optional message or post-login redirect URL from query string
  const urlParams = new URLSearchParams(window.location.search);
  const promptMsg = urlParams.get('msg');
  const redirectTarget = urlParams.get('redirect');
  const safeRedirect = (redirectTarget && redirectTarget.startsWith('/') && !redirectTarget.startsWith('//')) ? redirectTarget : null;

  if (promptMsg && !localStorage.getItem('neerthikana_user')) {
    showAlert(`🔒 ${promptMsg}`, 'info');
  }

  // Check if session exists in localStorage
  const storedUser = localStorage.getItem('neerthikana_user');
  if (storedUser) {
    try {
      const u = JSON.parse(storedUser);
      loginCard.style.display = 'none';
      alreadyLoggedCard.style.display = 'block';
      document.getElementById('user-display-name').textContent = u.full_name || 'Valued User';
      document.getElementById('user-display-phone').textContent = u.phone || '01711223344';
      document.getElementById('user-display-role').textContent = u.role || 'Tenant';
      document.getElementById('user-display-plan').textContent = u.subscription_plan || 'Free Starter';
    } catch (e) {
      localStorage.removeItem('neerthikana_user');
    }
  }

  // Logout handler
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('neerthikana_user');
      localStorage.removeItem('neerthikana_token');
      alreadyLoggedCard.style.display = 'none';
      loginCard.style.display = 'block';
      showAlert('Signed out successfully', 'info');
    });
  }

  // Role pill styles
  const roleRadios = document.querySelectorAll('input[name="auth_role"]');
  roleRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      document.querySelectorAll('.role-radio-label').forEach(l => l.classList.remove('active'));
      radio.closest('.role-radio-label').classList.add('active');
    });
  });

  // Step 1: Send OTP
  step1Form.addEventListener('submit', async (e) => {
    e.preventDefault();
    currentPhone = phoneInput.value.trim().replace(/\D/g, '');

    if (!currentPhone || currentPhone.length < 10) {
      showAlert('Please enter an 11-digit mobile number', 'error');
      return;
    }

    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = 'Sending Demo Code...';

    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: currentPhone })
      });
      const data = await res.json();

      if (data.success) {
        currentDemoOtp = data.demo_otp || '123456';
        demoCodeDisplay.textContent = currentDemoOtp;
        step2PhoneLabel.textContent = currentPhone;

        step1Form.style.display = 'none';
        step2Form.style.display = 'block';
        digitInputs[0].focus();
        showAlert('Demo code generated! Auto-fill or enter the 6-digit code shown.', 'success');
      } else {
        throw new Error(data.message || 'Failed to send OTP');
      }
    } catch (err) {
      showAlert(err.message, 'error');
    } finally {
      sendOtpBtn.disabled = false;
      sendOtpBtn.textContent = '📲 Send 6-Digit Demo OTP';
    }
  });

  // Auto-fill button
  autofillOtpBtn.addEventListener('click', () => {
    const chars = currentDemoOtp.split('');
    digitInputs.forEach((inp, idx) => {
      inp.value = chars[idx] || '';
    });
    digitInputs[5].focus();
  });

  // Digit inputs auto-advance
  digitInputs.forEach((inp, idx) => {
    inp.addEventListener('input', (e) => {
      if (inp.value && idx < 5) {
        digitInputs[idx + 1].focus();
      }
    });

    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !inp.value && idx > 0) {
        digitInputs[idx - 1].focus();
      }
    });
  });

  // Edit phone button
  editPhoneBtn.addEventListener('click', () => {
    step2Form.style.display = 'none';
    step1Form.style.display = 'block';
  });

  // Resend button
  resendBtn.addEventListener('click', async () => {
    const res = await fetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: currentPhone })
    });
    const data = await res.json();
    if (data.success) {
      currentDemoOtp = data.demo_otp;
      demoCodeDisplay.textContent = currentDemoOtp;
      showAlert('New demo code generated!', 'success');
    }
  });

  // Step 2: Verify OTP
  step2Form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const enteredCode = digitInputs.map(i => i.value).join('');

    if (enteredCode.length !== 6) {
      showAlert('Please enter the full 6-digit code', 'error');
      return;
    }

    verifyOtpBtn.disabled = true;
    verifyOtpBtn.textContent = 'Verifying...';

    const selectedRole = document.querySelector('input[name="auth_role"]:checked')?.value || 'tenant';

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: currentPhone,
          otp: enteredCode,
          role: selectedRole
        })
      });
      const data = await res.json();

      if (data.success && data.user) {
        localStorage.setItem('neerthikana_user', JSON.stringify(data.user));
        localStorage.setItem('neerthikana_token', data.token);

        showAlert(`🎉 Welcome ${data.user.full_name}! Redirecting...`, 'success');
        setTimeout(() => {
          if (safeRedirect) {
            window.location.href = safeRedirect;
          } else {
            window.location.href = data.user.role === 'landlord' ? '/inventory' : '/search';
          }
        }, 1000);
      } else {
        throw new Error(data.message || 'Invalid code');
      }
    } catch (err) {
      showAlert(err.message, 'error');
      verifyOtpBtn.disabled = false;
      verifyOtpBtn.textContent = '✅ Verify & Sign In';
    }
  });

  function showAlert(msg, type = 'info') {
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
});
