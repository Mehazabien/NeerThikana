/**
 * NeerThikana - Landlord Subscriptions & Pricing JS (session-verified, no localStorage role/user reliance)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const currentPlanName = document.getElementById('current-plan-name');
  const planAlert = document.getElementById('plan-alert');
  const selectBtns = document.querySelectorAll('.select-plan-btn');

  let activePlanId = 'free';
  const session = await window.NeerAuth.getSession();

  async function loadCurrentPlan() {
    if (!session.authenticated) {
      currentPlanName.textContent = 'Sign in to view your plan';
      updateButtons();
      return;
    }
    try {
      const res = await fetch('/api/subscriptions/current');
      const data = await res.json();
      if (data.success && data.data && data.data.plan) {
        activePlanId = data.data.plan.id;
        currentPlanName.textContent = data.data.plan.name;
        updateButtons();
      }
    } catch {
      currentPlanName.textContent = 'Free Starter';
    }
  }

  function updateButtons() {
    selectBtns.forEach(btn => {
      const pId = btn.getAttribute('data-plan');
      if (session.authenticated && pId === activePlanId) {
        btn.textContent = '✓ Current Plan';
        btn.classList.remove('btn-primary', 'btn-outline');
        btn.classList.add('btn-secondary');
        btn.style.opacity = '0.85';
      } else if (pId === 'pro') {
        btn.textContent = 'Upgrade to Pro (৳999)';
        btn.classList.remove('btn-secondary', 'btn-outline');
        btn.classList.add('btn-primary');
        btn.style.opacity = '1';
      } else if (pId === 'enterprise') {
        btn.textContent = 'Upgrade to Enterprise (৳2,499)';
        btn.classList.remove('btn-secondary', 'btn-primary');
        btn.classList.add('btn-outline');
        btn.style.opacity = '1';
      } else {
        btn.textContent = 'Switch to Free';
        btn.classList.remove('btn-secondary', 'btn-primary');
        btn.classList.add('btn-outline');
        btn.style.opacity = '1';
      }
    });
  }

  selectBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!session.authenticated) {
        window.location.href = '/login?msg=' + encodeURIComponent('Please sign in to manage your subscription') + '&redirect=/pricing';
        return;
      }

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
          currentPlanName.textContent = data.data.plan.name;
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
});
