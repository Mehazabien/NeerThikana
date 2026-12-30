/**
 * NeerThikana - Demo Payment Checkout JS
 * - Properly maps ?plan=pro, ?plan=enterprise, ?plan=featured, ?plan=banner
 * - Shows/hides property picker for featured vs subscription packages
 * - Disables checkout clearly for Demo Tenant / Demo Landlord accounts
 * - Never collects or sends real PINs or card details
 */
document.addEventListener('DOMContentLoaded', async () => {
  let selectedMethod = 'bkash';
  let selectedAmount = 499;
  let selectedPkgName = 'Featured Listing Badge (14 Days)';
  let selectedType = 'featured';
  let selectedDuration = '14 Days';

  const methodCards = document.querySelectorAll('.method-card');
  const paymentBoxes = {
    bkash: document.getElementById('box-bkash'),
    nagad: document.getElementById('box-nagad'),
    card: document.getElementById('box-card')
  };

  const summaryPkgName = document.getElementById('summary-pkg-name');
  const summaryPkgSubtotal = document.getElementById('summary-pkg-subtotal');
  const summaryDuration = document.getElementById('summary-duration');
  const summaryTotal = document.getElementById('summary-total');
  const payNowBtn = document.getElementById('pay-now-btn');
  const propertySelectWrap = document.getElementById('property-select-wrap');
  const propertySelect = document.getElementById('property-select');
  const demoBanner = document.getElementById('demo-readonly-checkout-banner');

  const session = await window.NeerAuth.getSession();
  const isDemo = Boolean(session.authenticated && session.user && session.user.is_demo);
  const isTenant = Boolean(session.authenticated && session.user && session.user.role === 'tenant' && !isDemo);

  if (isDemo && demoBanner) {
    demoBanner.style.display = 'flex';
  }

  function applyRadioSelection(radio) {
    if (!radio) return;
    radio.checked = true;
    selectedAmount = parseFloat(radio.value);
    selectedPkgName = radio.getAttribute('data-name');
    selectedType = radio.getAttribute('data-type') || 'featured';
    selectedDuration = radio.getAttribute('data-duration') || '14 Days';
    updateSummary();
  }

  function updateSummary() {
    if (summaryPkgName) summaryPkgName.textContent = selectedPkgName;
    if (summaryPkgSubtotal) summaryPkgSubtotal.textContent = `৳${selectedAmount.toLocaleString('en-IN')}`;
    if (summaryDuration) summaryDuration.textContent = selectedDuration;
    if (summaryTotal) summaryTotal.textContent = `৳${selectedAmount.toLocaleString('en-IN')}`;
    if (propertySelectWrap) {
      propertySelectWrap.style.display = selectedType === 'featured' ? 'block' : 'none';
    }
    if (payNowBtn) {
      if (isDemo) {
        payNowBtn.disabled = true;
        payNowBtn.textContent = 'Complete Demo Payment — Demo Read-Only';
        payNowBtn.style.opacity = '0.68';
        payNowBtn.style.cursor = 'not-allowed';
      } else if (isTenant && selectedType === 'subscription') {
        payNowBtn.disabled = true;
        payNowBtn.textContent = 'Landlord account required for plans';
        payNowBtn.style.opacity = '0.68';
      } else if (isTenant && selectedType === 'featured') {
        payNowBtn.disabled = true;
        payNowBtn.textContent = 'Landlord account required for promotions';
        payNowBtn.style.opacity = '0.68';
      } else {
        payNowBtn.disabled = false;
        payNowBtn.textContent = `Complete Demo Payment (৳${selectedAmount.toLocaleString('en-IN')})`;
        payNowBtn.style.opacity = '1';
      }
    }
  }

  // Honor ?plan=pro | enterprise | featured | banner
  const urlParams = new URLSearchParams(window.location.search);
  const paramPlan = (urlParams.get('plan') || '').toLowerCase();
  const paramPropId = urlParams.get('property_id');

  const initialRadio = paramPlan
    ? document.querySelector(`input[name="pkg_choice"][data-id="${paramPlan}"]`)
    : document.querySelector('input[name="pkg_choice"]:checked');
  applyRadioSelection(initialRadio || document.querySelector('input[name="pkg_choice"]'));

  methodCards.forEach(card => {
    card.addEventListener('click', () => {
      methodCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      selectedMethod = card.getAttribute('data-method');
      Object.keys(paymentBoxes).forEach(m => paymentBoxes[m].classList.remove('active'));
      if (paymentBoxes[selectedMethod]) paymentBoxes[selectedMethod].classList.add('active');
    });
  });

  document.querySelectorAll('input[name="pkg_choice"]').forEach(radio => {
    radio.addEventListener('change', (e) => applyRadioSelection(e.target));
  });

  // Load only properties owned by signed-in landlord/admin
  try {
    const invRes = await fetch('/api/landlord/inventory');
    if (invRes.ok) {
      const data = await invRes.json();
      const props = (data && data.data) || [];
      if (propertySelect) {
        propertySelect.textContent = '';
        if (props.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.textContent = 'No owned properties available to promote';
          propertySelect.appendChild(opt);
        } else {
          props.slice(0, 30).forEach(p => {
            const opt = document.createElement('option');
            opt.value = String(p.id);
            opt.textContent = `#${p.id} - ${p.title} (${p.district} - ৳${p.total_monthly_cost || p.base_rent}/mo)`;
            if (paramPropId && parseInt(paramPropId, 10) === Number(p.id)) opt.selected = true;
            propertySelect.appendChild(opt);
          });
        }
      }
    } else if (propertySelect) {
      propertySelect.innerHTML = '<option value="">Landlord property required for promotions</option>';
    }
  } catch {}

  payNowBtn.addEventListener('click', async () => {
    if (isDemo || isTenant) return;

    const propId = selectedType === 'featured' && propertySelect ? propertySelect.value : null;
    if (selectedType === 'featured' && !propId) {
      alert('Please select one of your own properties to promote.');
      return;
    }

    payNowBtn.disabled = true;
    payNowBtn.textContent = 'Processing Demo Checkout...';

    let accountRef = '';
    if (selectedMethod === 'bkash') {
      accountRef = document.getElementById('bkash-number').value.trim();
    } else if (selectedMethod === 'nagad') {
      accountRef = document.getElementById('nagad-number').value.trim();
    }

    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property_id: propId,
          package_name: selectedPkgName,
          payment_method: selectedMethod,
          account_number: accountRef
        })
      });
      const data = await res.json();
      if (res.ok && data.success && data.data) {
        const qs = new URLSearchParams({
          trx_id: data.data.trx_id,
          amount: String(data.data.amount),
          method: data.data.payment_method,
          property_id: String(data.data.property_id || '')
        });
        window.location.href = `/payment-success?${qs.toString()}`;
      } else {
        throw new Error(data.message || 'Demo checkout failed');
      }
    } catch (err) {
      alert('Error during demo checkout: ' + err.message);
      updateSummary();
    }
  });
});
