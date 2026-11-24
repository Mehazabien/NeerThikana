/**
 * NeerThikana - Demo Payment Checkout JS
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

  // Check URL query parameters for pre-selected property or plan
  const urlParams = new URLSearchParams(window.location.search);
  const paramPropId = urlParams.get('property_id');
  const paramPlan = urlParams.get('plan');
  const paramAmount = urlParams.get('amount');

  if (paramAmount) {
    selectedAmount = parseFloat(paramAmount);
  }

  // Method tab click
  methodCards.forEach(card => {
    card.addEventListener('click', () => {
      methodCards.forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      selectedMethod = card.getAttribute('data-method');

      Object.keys(paymentBoxes).forEach(m => {
        paymentBoxes[m].classList.remove('active');
      });
      paymentBoxes[selectedMethod].classList.add('active');
    });
  });

  // Package radio selection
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
    payBtnLabel.textContent = `Pay ৳${selectedAmount} (Demo)`;
  }

  // Load properties into dropdown if available
  fetch('/api/properties')
    .then(r => r.json())
    .then(data => {
      const props = data.data || [];
      if (props.length > 0) {
        propertySelect.innerHTML = props.slice(0, 15).map(p => `
          <option value="${p.id}" ${paramPropId && parseInt(paramPropId, 10) === p.id ? 'selected' : ''}>
            #${p.id} - ${p.title} (${p.district} - ৳${p.total_monthly_cost || p.rent_amount})
          </option>
        `).join('');
      }
    })
    .catch(err => console.log('Loaded default properties list'));

  // Trigger payment
  payNowBtn.addEventListener('click', async () => {
    payNowBtn.disabled = true;
    payNowBtn.innerHTML = '<span>⏳</span> Processing Demo Transaction...';

    const propId = propertySelect.value;
    let accountNum = '01711223344';
    if (selectedMethod === 'bkash') {
      accountNum = document.getElementById('bkash-number').value.trim() || '01711223344';
    } else if (selectedMethod === 'nagad') {
      accountNum = document.getElementById('nagad-number').value.trim() || '01811223344';
    } else {
      accountNum = '•••• •••• •••• 4242';
    }

    const payload = {
      property_id: propId,
      package_name: selectedPkgName,
      amount: selectedAmount,
      payment_method: selectedMethod,
      account_number: accountNum,
      customer_name: 'Valued Landlord',
      customer_phone: accountNum.startsWith('01') ? accountNum : '01711223344'
    };

    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success && data.data) {
        // Redirect to success receipt
        window.location.href = `/payment-success?trx_id=${data.data.trx_id}&amount=${data.data.amount}&method=${data.data.payment_method}&property_id=${data.data.property_id}`;
      } else {
        throw new Error(data.message || 'Payment simulation failed');
      }
    } catch (err) {
      alert('Error during checkout: ' + err.message);
      payNowBtn.disabled = false;
      payNowBtn.innerHTML = '<span>💳</span> <span id="pay-btn-label">Pay ' + selectedAmount + ' (Demo)</span>';
    }
  });
});
