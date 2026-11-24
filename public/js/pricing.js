/**
 * NeerThikana - Landlord Subscriptions & Pricing JS
 */

document.addEventListener('DOMContentLoaded', async () => {
  const currentPlanName = document.getElementById('current-plan-name');
  const planAlert = document.getElementById('plan-alert');
  const selectBtns = document.querySelectorAll('.select-plan-btn');

  // Load current subscription
  let activePlanId = 'free';

  async function loadCurrentPlan() {
    try {
      const res = await fetch('/api/subscriptions/current?user_id=1');
      const data = await res.json();
      if (data.success && data.data && data.data.plan) {
        activePlanId = data.data.plan.id;
        currentPlanName.textContent = data.data.plan.name;
        updateButtons();
      }
    } catch (err) {
      console.log('Using default subscription plan');
      currentPlanName.textContent = 'Free Starter';
    }
  }

  function updateButtons() {
    selectBtns.forEach(btn => {
      const pId = btn.getAttribute('data-plan');
      if (pId === activePlanId) {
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

  // Handle Plan Selection
  selectBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const targetPlan = btn.getAttribute('data-plan');

      // If user clicks a paid plan, allow them to choose direct activation or checkout flow
      if (targetPlan !== 'free') {
        const proceedCheckout = confirm(`Would you like to proceed to the Demo Payment checkout for the ${targetPlan === 'pro' ? 'Pro Landlord (৳999)' : 'Enterprise (৳2,499)'} plan?`);
        if (proceedCheckout) {
          window.location.href = `/checkout?plan=${targetPlan}&amount=${targetPlan === 'pro' ? 999 : 2499}`;
          return;
        }
      }

      // Direct selection / save to account
      btn.disabled = true;
      btn.textContent = 'Updating Plan...';

      try {
        const res = await fetch('/api/subscriptions/select', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: 1,
            plan_id: targetPlan
          })
        });
        const data = await res.json();

        if (data.success && data.data) {
          activePlanId = data.data.plan.id;
          currentPlanName.textContent = data.data.plan.name;
          updateButtons();

          // Also update localStorage if user is logged in
          const storedUser = localStorage.getItem('neerthikana_user');
          if (storedUser) {
            try {
              const u = JSON.parse(storedUser);
              u.subscription_plan = data.data.plan.name;
              localStorage.setItem('neerthikana_user', JSON.stringify(u));
            } catch (e) {}
          }

          showAlert(`🎉 Successfully switched to ${data.data.plan.name}! Saved to landlord account.`, 'success');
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
