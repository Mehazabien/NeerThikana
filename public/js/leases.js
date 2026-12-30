/**
 * NeerThikana - Digital Lease Agreements Script (XSS-safe & session-verified)
 */
function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

document.addEventListener('DOMContentLoaded', async () => {
  const esc = (v) => window.NeerSafe.escapeHtml(v);

  const tbody = document.getElementById('leases-tbody');
  const countBadge = document.getElementById('leases-count-badge');
  const modal = document.getElementById('lease-modal');
  const openModalBtn = document.getElementById('open-lease-modal-btn');
  const closeModalBtn = document.getElementById('close-lease-modal');
  const leaseForm = document.getElementById('lease-form');
  const propSelect = document.getElementById('modal-lease-property');
  const rentInput = document.getElementById('lease-monthly-rent');
  const serviceInput = document.getElementById('lease-service-charge');
  const advanceInput = document.getElementById('lease-advance');
  const startDateInput = document.getElementById('lease-start-date');
  const endDateInput = document.getElementById('lease-end-date');

  const session = await window.NeerAuth.getSession();
  const isDemo = Boolean(session.authenticated && session.user && session.user.is_demo);
  const isTenant = Boolean(session.authenticated && session.user && session.user.role === 'tenant');
  if (openModalBtn && (isDemo || isTenant)) {
    openModalBtn.disabled = true;
    openModalBtn.textContent = isDemo ? 'Demo account — read only' : 'Landlords draft agreements';
    openModalBtn.style.opacity = '0.68';
  }

  const today = new Date();
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const nextYear = new Date(nextMonth.getFullYear() + 1, nextMonth.getMonth(), 0);
  if (startDateInput) startDateInput.value = nextMonth.toISOString().split('T')[0];
  if (endDateInput) endDateInput.value = nextYear.toISOString().split('T')[0];

  if (openModalBtn) openModalBtn.addEventListener('click', () => { if (isDemo || isTenant) return; populatePropertyDropdown(); modal.style.display = 'flex'; });
  if (closeModalBtn) closeModalBtn.addEventListener('click', () => { modal.style.display = 'none'; });
  window.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });

  async function populatePropertyDropdown() {
    try {
      const res = await fetch('/api/landlord/inventory');
      const json = await res.json();
      if (json.success && propSelect) {
        propSelect.innerHTML = '<option value="">Choose one of your properties...</option>';
        json.data.forEach(p => {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = `${p.title} (${p.thana}, ${p.district}) - ৳${p.base_rent}/mo`;
          opt.dataset.rent = p.base_rent;
          opt.dataset.service = p.service_charge;
          propSelect.appendChild(opt);
        });
      }
    } catch {
      console.error('Error fetching property dropdown');
    }
  }

  if (propSelect) {
    propSelect.addEventListener('change', () => {
      const selected = propSelect.options[propSelect.selectedIndex];
      if (selected && selected.dataset.rent) {
        const r = parseFloat(selected.dataset.rent);
        const s = parseFloat(selected.dataset.service || 0);
        if (rentInput) rentInput.value = r;
        if (serviceInput) serviceInput.value = s;
        if (advanceInput) advanceInput.value = r * 2;
      }
    });
  }

  async function loadLeases() {
    try {
      const res = await fetch('/api/leases');
      const json = await res.json();
      if (!json.success || !json.data) return;
      renderTable(json.data);
    } catch {
      console.error('Error loading leases');
    }
  }

  function renderTable(items) {
    tbody.textContent = '';
    countBadge.textContent = `${items.length} ${items.length === 1 ? 'Agreement' : 'Agreements'}`;

    if (items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 40px; color: var(--color-text-muted);">No lease agreements found for your account.</td></tr>';
      return;
    }

    items.forEach(l => {
      const tr = document.createElement('tr');
      const statusBadge = l.status === 'active'
        ? '<span class="status-pill accepted">● Active</span>'
        : l.status === 'terminated'
        ? '<span class="status-pill declined">Terminated</span>'
        : '<span class="status-pill pending">Draft</span>';
      const durationStr = `${new Date(l.start_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} – ${new Date(l.end_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;

      tr.innerHTML = `
        <td><strong style="color: var(--color-primary); font-family: monospace;">${esc(l.agreement_number)}</strong></td>
        <td><strong>${esc(l.property_title)}</strong><div class="prop-info-sub">${esc(l.property_location)}</div></td>
        <td><div>${esc(l.tenant_name)}</div><div class="prop-info-sub">${esc(l.tenant_phone)}</div></td>
        <td>${esc(durationStr)}</td>
        <td style="font-weight: 700;">${esc(formatBDT(l.monthly_rent))}</td>
        <td>${esc(formatBDT(l.advance_amount))} (${esc(l.advance_deposit_months || 2)} mos)</td>
        <td>${statusBadge}</td>
        <td><div class="action-buttons"><a href="/lease-view?id=${encodeURIComponent(l.id)}" class="btn-toggle" style="background: var(--color-accent-subtle); color: var(--color-primary); font-weight: 700;">📄 View Document</a></div></td>
      `;
      tbody.appendChild(tr);
    });
  }

  if (leaseForm) {
    leaseForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await fetch('/api/leases', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            property_id: propSelect.value,
            landlord_name: document.getElementById('lease-landlord-name').value.trim(),
            landlord_phone: document.getElementById('lease-landlord-phone').value.trim(),
            tenant_name: document.getElementById('lease-tenant-name').value.trim(),
            tenant_phone: document.getElementById('lease-tenant-phone').value.trim(),
            tenant_nid: document.getElementById('lease-tenant-nid').value.trim(),
            start_date: startDateInput.value,
            end_date: endDateInput.value,
            monthly_rent: rentInput.value,
            service_charge: serviceInput.value,
            advance_amount: advanceInput.value,
            notice_period_days: document.getElementById('lease-notice-days').value,
            payment_due_day: document.getElementById('lease-due-day').value,
            special_terms: document.getElementById('lease-terms').value.trim()
          })
        });
        const json = await res.json();
        if (json.success) {
          alert(`Lease Agreement drafted! Ref: ${json.data.agreement_number}`);
          modal.style.display = 'none';
          leaseForm.reset();
          loadLeases();
          window.location.href = `/lease-view?id=${encodeURIComponent(json.data.id)}`;
        } else {
          alert('Error: ' + (json.message || 'Failed to draft agreement'));
        }
      } catch {
        console.error('Submission error');
      }
    });
  }

  loadLeases();
});
