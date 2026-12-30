/**
 * NeerThikana - Landlord Property Form Script
 * Features live Total Monthly Cost calculation and API submission
 */

function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('property-form');
  const submitBtn = document.getElementById('submit-btn');
  const session = await window.NeerAuth.getSession();
  const isDemo = Boolean(session.authenticated && session.user && session.user.is_demo);
  if (isDemo && submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Demo account — read only';
    submitBtn.style.opacity = '0.68';
    if (form && !document.getElementById('demo-readonly-banner')) {
      const notice = document.createElement('div');
      notice.id = 'demo-readonly-banner';
      notice.style.cssText = 'margin-bottom:18px;padding:12px 16px;border-radius:10px;background:#fef3c7;border:1px solid #fcd34d;color:#92400e;font-size:0.88rem;';
      notice.textContent = 'Read-only demo account: you can preview the form and live total monthly cost calculator, but publishing new properties is disabled for demo sessions.';
      form.parentNode.insertBefore(notice, form);
    }
  }
  const baseRentInput = document.getElementById('form-base-rent');
  const serviceChargeInput = document.getElementById('form-service-charge');
  const gasBillInput = document.getElementById('form-gas-bill');
  const waterBillInput = document.getElementById('form-water-bill');
  const elecBillInput = document.getElementById('form-elec-bill');

  const previewBaseRent = document.getElementById('preview-base-rent');
  const previewUtilities = document.getElementById('preview-utilities');
  const previewTotalCost = document.getElementById('preview-total-cost');

  // Set default available date to today
  const dateInput = document.getElementById('form-available-date');
  if (dateInput) {
    dateInput.value = new Date().toISOString().split('T')[0];
  }

  // Live Total Cost Calculator Function
  function calculateTotalCost() {
    const base = parseFloat(baseRentInput.value) || 0;
    const service = parseFloat(serviceChargeInput.value) || 0;
    const gas = parseFloat(gasBillInput.value) || 0;
    const water = parseFloat(waterBillInput.value) || 0;
    const elec = parseFloat(elecBillInput.value) || 0;

    const totalUtilities = service + gas + water + elec;
    const totalCost = base + totalUtilities;

    if (previewBaseRent) previewBaseRent.textContent = formatBDT(base);
    if (previewUtilities) previewUtilities.textContent = '+ ' + formatBDT(totalUtilities);
    if (previewTotalCost) previewTotalCost.textContent = formatBDT(totalCost) + ' / mo';
  }

  // Attach real-time input event listeners
  [baseRentInput, serviceChargeInput, gasBillInput, waterBillInput, elecBillInput].forEach(inp => {
    if (inp) {
      inp.addEventListener('input', calculateTotalCost);
      inp.addEventListener('change', calculateTotalCost);
    }
  });

  // Calculate initial values
  calculateTotalCost();

  // Form Submission
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Publishing Property...';
      }

      if (isDemo) {
        alert('Demo account is read-only. Publishing listings is disabled.');
        return;
      }

      const floorNum = parseInt(document.getElementById('form-floor').value, 10);
      const totalFloorsNum = parseInt(document.getElementById('form-total-floors').value, 10);
      if (Number.isFinite(floorNum) && Number.isFinite(totalFloorsNum) && floorNum > totalFloorsNum) {
        alert('Floor number cannot exceed total floors in the building.');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Publish Property to Inventory';
        }
        return;
      }

      const rawPhotoUrl = document.getElementById('form-photo').value.trim();
      if (rawPhotoUrl && !/^https?:\/\//i.test(rawPhotoUrl)) {
        alert('Photo URL must start with http:// or https://');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Publish Property to Inventory';
        }
        return;
      }

      const payload = {
        title: document.getElementById('form-title').value.trim(),
        category: document.getElementById('form-category').value,
        available_from: document.getElementById('form-available-date').value,
        description: document.getElementById('form-description').value.trim(),
        district: document.getElementById('form-district') ? document.getElementById('form-district').value : 'Dhaka',
        thana: document.getElementById('form-thana').value.trim(),
        area_address: document.getElementById('form-address').value.trim(),
        bedrooms: parseInt(document.getElementById('form-bedrooms').value, 10),
        bathrooms: parseInt(document.getElementById('form-bathrooms').value, 10),
        balconies: parseInt(document.getElementById('form-balconies').value, 10),
        size_sqft: parseInt(document.getElementById('form-sqft').value, 10),
        floor_number: parseInt(document.getElementById('form-floor').value, 10),
        total_floors: parseInt(document.getElementById('form-total-floors').value, 10),
        has_lift: document.getElementById('form-lift').value === '1',
        gas_type: document.getElementById('form-gas').value,
        water_supply: document.getElementById('form-water').value,
        generator_backup: document.getElementById('form-generator').value,
        electricity_type: document.getElementById('form-electricity').value,
        bachelor_allowed: document.getElementById('form-bachelor').value === '1',
        // Cost breakdown fields
        base_rent: parseFloat(baseRentInput.value) || 0,
        service_charge: parseFloat(serviceChargeInput.value) || 0,
        est_gas_bill: parseFloat(gasBillInput.value) || 0,
        est_water_bill: parseFloat(waterBillInput.value) || 0,
        est_electricity_bill: parseFloat(elecBillInput.value) || 0,
        advance_deposit_months: parseInt(document.getElementById('form-advance').value, 10),
        photo_url: document.getElementById('form-photo').value.trim()
      };

      try {
        const res = await fetch('/api/landlord/properties', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const json = await res.json();

        if (json.success) {
          alert(`✅ Property Published Successfully!\n\n"${payload.title}" is now added to your inventory with a calculated Total Monthly Cost of ${formatBDT(json.data.total_monthly_cost)}/mo.`);
          window.location.href = '/inventory';
        } else {
          alert('Error: ' + (json.message || 'Failed to publish property'));
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Publish Property to Inventory';
          }
        }
      } catch (err) {
        console.error('Submission error:', err);
        alert('Server connection error. Please verify the server is running.');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Publish Property to Inventory';
        }
      }
    });
  }
});
