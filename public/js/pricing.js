/**
 * NeerThikana - Landlord Subscriptions & Pricing JS
 * - Logged-out visitors see sign-in guidance only (no Active Plan or active switch buttons).
 * - Demo accounts cannot mutate persisted subscriptions.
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
      if (activeBanner) activeBanner.style.display = 'inline-block';
      if (currentPlanName) currentPlanName.textContent = 'Free Starter (Read-only Demo)';
      if (guidanceBox) guidanceBox.style.display = 'flex';
      if (guidanceText) {
        guidanceText.textContent = 'Isolated demo accounts cannot modify persisted subscriptions or complete real payments.';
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
      if (isDemo || isAdmin) {
        btn.disabled = true;
        btn.textContent = isDemo ? 'Demo account — read only' : 'Unavailable for admin';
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
        btn.textContent = 'Upgrade to Pro (৳999)';
        btn.classList.remove('btn-secondary', 'btn-outline');
        btn.classList.add('btn-primary');
      } else if (pId === 'enterprise') {
        btn.textContent = 'Upgrade to Enterprise (৳2,499)';
        btn.classList.remove('btn-secondary', 'btn-primary');
        btn.classList.add('btn-outline');
      } else {
        btn.textContent = 'Switch to Free';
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
      if (isDemo || isAdmin) return;

      const targetPlan = btn.getAttribute('data-plan');
      if (targetPlan !== 'free') {
        const proceedCheckout = confirm(`Proceed to Demo Payment checkout for the ${targetPlan === 'pro' ? 'Pro Landlord (৳999)' : 'Enterprise (৳2,499)'} plan?`);
        if (proceedCheckout) {
          window.location.href = `/checkout?plan=${encodeURIComponent(targetPlan)}&amount=${targetPlan === 'pro' ? 999 : 2499}`;
          return;
        }
      }

      btn.disabled = true;
      btn.textContent = 'Updating Plan...';

      try {
        const res = await fetch('/api/subscriptions/select', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plan_id: targetPlan })
        });
        const data = await res.json();
        if (data.success && data.data) {
          activePlanId = data.data.plan.id;
          if (currentPlanName) currentPlanName.textContent = data.data.plan.name;
          updateButtons();
          showAlert(`Successfully switched to ${data.data.plan.name}!`, 'success');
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

  // Re-sync cleanly once auth-session emits its ready event
  window.addEventListener('neer:session-ready', () => {
    if (typeof window.NeerAuth.getSessionUser === 'function') {
      const u = window.NeerAuth.getSessionUser();
      if (u && u.is_demo) {
        if (activeBanner) activeBanner.style.display = 'inline-block';
        if (currentPlanName) currentPlanName.textContent = 'Free Starter (Read-only Demo)';
        selectBtns.forEach(btn => {
          btn.disabled = true;
          btn.textContent = 'Demo account — read only';
          btn.style.opacity = '0.68';
        });
      }
    }
  });
});
