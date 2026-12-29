/**
 * NeerThikana - Demo Payment Checkout JS (XSS-safe & session-verified)
 */
document.addEventListener('DOMContentLoaded', () => {
  let selectedMethod = 'bkash';
  let selectedAmount = 499;
  let selectedPkgName = 'Featured Listing Badge (14 Days)';

  const methodCards = document.querySelectorAll('.method-card');
  const paymentBoxes = {
    bkash: document.getElementById('box-bkash'),
    nagad: document.getElementById('box-nagad'),
    card: document.getElementById('box-card')
  };

  const summaryPkgName = document.getElementById('summary-pkg-name');
  const summaryPkgSubtotal = document.getElementById('summary-pkg-subtotal');
  const summaryTotal = document.getElementById('summary-total');
  const payBtnLabel = document.getElementById('pay-btn-label');
  const payNowBtn = document.getElementById('pay-now-btn');
  const propertySelect = document.getElementById('property-select');

  const urlParams = new URLSearchParams(window.location.search);
  const paramPropId = urlParams.get('property_id');
  const paramAmount = urlParams.get('amount');
  if (paramAmount && Number.isFinite(parseFloat(paramAmount))) {
    selectedAmount = parseFloat(paramAmount);
  }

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
    radio.addEventListener('change', (e) => {
      selectedAmount = parseFloat(e.target.value);
      selectedPkgName = e.target.getAttribute('data-name');
      updateSummary();
    });
  });

  function updateSummary() {
    summaryPkgName.textContent = selectedPkgName;
    summaryPkgSubtotal.textContent = `৳${selectedAmount}`;
    summaryTotal.textContent = `৳${selectedAmount}`;
    if (payBtnLabel) payBtnLabel.textContent = `Pay ৳${selectedAmount} (Demo)`;
  }

  // Load only properties owned by the signed-in landlord/admin (using safe DOM Option elements)
  fetch('/api/landlord/inventory')
    .then(r => r.json())
    .then(data => {
      const props = (data && data.data) || [];
      if (propertySelect) {
        propertySelect.textContent = '';
        if (props.length === 0) {
          const opt = document.createElement('option');
          opt.value = '';
          opt.textContent = 'Account Plan / General Demo Checkout';
          propertySelect.appendChild(opt);
          return;
        }
        props.slice(0, 20).forEach(p => {
          const opt = document.createElement('option');
          opt.value = String(p.id);
          opt.textContent = `#${p.id} - ${p.title} (${p.district} - ৳${p.total_monthly_cost || p.base_rent})`;
          if (paramPropId && parseInt(paramPropId, 10) === Number(p.id)) opt.selected = true;
          propertySelect.appendChild(opt);
        });
      }
    })
    .catch(() => {});

  payNowBtn.addEventListener('click', async () => {
    payNowBtn.disabled = true;
    payNowBtn.textContent = '⏳ Processing Demo Transaction...';

    const propId = propertySelect ? propertySelect.value : '';
    let accountNum = '';
    if (selectedMethod === 'bkash') {
      accountNum = document.getElementById('bkash-number').value.trim();
    } else if (selectedMethod === 'nagad') {
      accountNum = document.getElementById('nagad-number').value.trim();
    }

    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property_id: propId || null,
          package_name: selectedPkgName,
          payment_method: selectedMethod,
          account_number: accountNum
        })
      });
      const data = await res.json();
      if (data.success && data.data) {
        const qs = new URLSearchParams({
          trx_id: data.data.trx_id,
          amount: String(data.data.amount),
          method: data.data.payment_method,
          property_id: String(data.data.property_id || '')
        });
        window.location.href = `/payment-success?${qs.toString()}`;
      } else {
        throw new Error(data.message || 'Payment simulation failed');
      }
    } catch (err) {
      alert('Error during checkout: ' + err.message);
      payNowBtn.disabled = false;
      payNowBtn.textContent = `Pay ৳${selectedAmount} (Demo)`;
    }
  });
});
