/**
 * NeerThikana - Landlord Subscriptions & Pricing JS
 * - Cancel on Upgrade confirmation MUST return immediately (never calls /select!)
 * - Paid plans route to /checkout?plan=<id>&amount=<price>
 * - Logged-out visitors see sign-in guidance; demo accounts see clear read-only state (no Active Plan badge)
 * - Tenants cannot select landlord plans
 */
document.addEventListener('DOMContentLoaded', async () => {
  const activeBanner = document.getElementById('active-plan-banner');
  const currentPlanName = document.getElementById('current-plan-name');
  const guidanceBox = document.getElementById('pricing-auth-guidance');
  const guidanceText = document.getElementById('pricing-auth-guidance-text');
  const planAlert = document.getElementById('plan-alert');
  const selectBtns = document.querySelectorAll('.select-plan-btn');

  let activePlanId = 'free';
  const session = await window.NeerAuth.getSession();
  const isLoggedIn = Boolean(session.authenticated && session.user);
  const isDemo = Boolean(isLoggedIn && session.user.is_demo);
  const isAdmin = Boolean(isLoggedIn && session.user.role === 'admin' && !isDemo);
  const isTenant = Boolean(isLoggedIn && session.user.role === 'tenant' && !isDemo);

  async function loadCurrentPlan() {
    if (!isLoggedIn) {
      if (activeBanner) activeBanner.style.display = 'none';
      if (guidanceBox) guidanceBox.style.display = 'flex';
      if (guidanceText) {
        guidanceText.textContent = 'Sign in to view your active plan or manage subscriptions. Guests cannot switch plans.';
      }
      updateButtons();
      return;
    }

    if (isDemo) {
      if (activeBanner) activeBanner.style.display = 'none';
      if (guidanceBox) guidanceBox.style.display = 'flex';
      if (guidanceText) {
        guidanceText.textContent = 'Read-only demo default: Free Starter. Isolated demo accounts cannot purchase or switch subscription plans.';
      }
      updateButtons();
      return;
    }

    if (isAdmin) {
      if (activeBanner) activeBanner.style.display = 'none';
      if (guidanceBox) guidanceBox.style.display = 'flex';
      if (guidanceText) {
        guidanceText.textContent = 'Administrator accounts do not use landlord subscription plans.';
      }
      updateButtons();
      return;
    }

    if (isTenant) {
      if (activeBanner) activeBanner.style.display = 'none';
      if (guidanceBox) guidanceBox.style.display = 'flex';
      if (guidanceText) {
        guidanceText.textContent = 'Landlord subscription plans apply to Landlord accounts only. Tenant accounts do not need a paid plan.';
      }
      updateButtons();
      return;
    }

    if (activeBanner) activeBanner.style.display = 'inline-block';
    try {
      const res = await fetch('/api/subscriptions/current');
      const data = await res.json();
      if (data.success && data.data && data.data.plan) {
        activePlanId = data.data.plan.id;
        if (currentPlanName) currentPlanName.textContent = data.data.plan.name;
      }
    } catch {
      if (currentPlanName) currentPlanName.textContent = 'Free Starter';
    }
    updateButtons();
  }

  function updateButtons() {
    selectBtns.forEach(btn => {
      const pId = btn.getAttribute('data-plan');
      if (!isLoggedIn) {
        btn.disabled = false;
        btn.textContent = 'Sign in to choose plan';
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-outline');
        return;
      }
      if (isDemo || isAdmin || isTenant) {
        btn.disabled = true;
        btn.textContent = isDemo
          ? 'Demo account — read only'
          : (isTenant ? 'Landlord account only' : 'Unavailable for admin');
        btn.style.opacity = '0.68';
        return;
      }

      btn.disabled = false;
      btn.style.opacity = '1';
      if (pId === activePlanId) {
        btn.textContent = '✓ Current Plan';
        btn.classList.remove('btn-primary', 'btn-outline');
        btn.classList.add('btn-secondary');
        btn.style.opacity = '0.85';
      } else if (pId === 'pro') {
        btn.textContent = 'Upgrade to Pro Landlord (৳999)';
        btn.classList.remove('btn-secondary', 'btn-outline');
        btn.classList.add('btn-primary');
      } else if (pId === 'enterprise') {
        btn.textContent = 'Upgrade to Enterprise Builder (৳2,499)';
        btn.classList.remove('btn-secondary', 'btn-primary');
        btn.classList.add('btn-outline');
      } else {
        btn.textContent = 'Switch to Free Starter';
        btn.classList.remove('btn-secondary', 'btn-primary');
        btn.classList.add('btn-outline');
      }
    });
  }

  selectBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!isLoggedIn) {
        window.location.href = '/login?msg=' + encodeURIComponent('Please sign in to manage your subscription') + '&redirect=/pricing';
        return;
      }
      if (isDemo || isAdmin || isTenant) return;

      const targetPlan = btn.getAttribute('data-plan');
      if (targetPlan === activePlanId) return;

      // Paid plans MUST go through demo checkout; clicking Cancel aborts completely!
      if (targetPlan !== 'free') {
        const label = targetPlan === 'pro' ? 'Pro Landlord (৳999/month)' : 'Enterprise Builder (৳2,499/month)';
        const amount = targetPlan === 'pro' ? 999 : 2499;
        const proceedCheckout = confirm(`Proceed to Demo Checkout for ${label}?`);
        if (!proceedCheckout) {
          return;
        }
        window.location.href = `/checkout?plan=${encodeURIComponent(targetPlan)}&amount=${amount}`;
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Updating Plan...';

      try {
        const res = await fetch('/api/subscriptions/select', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan_id: 'free' })
        });
        const data = await res.json();
        if (data.success && data.data) {
          activePlanId = data.data.plan.id;
          if (currentPlanName) currentPlanName.textContent = data.data.plan.name;
          updateButtons();
          showAlert(`Switched to ${data.data.plan.name}.`, 'success');
        } else {
          throw new Error(data.message || 'Failed to update plan');
        }
      } catch (err) {
        showAlert(err.message, 'error');
      } finally {
        btn.disabled = false;
        updateButtons();
      }
    });
  });

  function showAlert(msg, type = 'info') {
    planAlert.style.display = 'block';
    if (type === 'success') {
      planAlert.style.background = '#dcfce7';
      planAlert.style.color = '#166534';
      planAlert.style.border = '1px solid #86efac';
    } else {
      planAlert.style.background = '#fee2e2';
      planAlert.style.color = '#991b1b';
      planAlert.style.border = '1px solid #fca5a5';
    }
    planAlert.textContent = msg;
  }

  await loadCurrentPlan();
});
