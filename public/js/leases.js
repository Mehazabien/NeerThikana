/**
 * NeerThikana - Digital Lease Agreements Script
 * Implements Feature 5: Agreement generation, listing, and lifecycle management
 */

function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

document.addEventListener('DOMContentLoaded', () => {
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

  // Default dates: Next month 1st to 1 year later
  const today = new Date();
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
  const nextYear = new Date(nextMonth.getFullYear() + 1, nextMonth.getMonth(), 0);

  if (startDateInput) startDateInput.value = nextMonth.toISOString().split('T')[0];
  if (endDateInput) endDateInput.value = nextYear.toISOString().split('T')[0];

  // Open modal
  if (openModalBtn) {
    openModalBtn.addEventListener('click', () => {
      populatePropertyDropdown();
      modal.style.display = 'flex';
    });
  }

  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', () => {
      modal.style.display = 'none';
    });
  }

  window.addEventListener('click', (e) => {
    if (e.target === modal) modal.style.display = 'none';
  });

  async function populatePropertyDropdown() {
    try {
      const res = await fetch('/api/properties');
      const json = await res.json();
      if (json.success && propSelect) {
        propSelect.innerHTML = `<option value="">Choose a rental property...</option>`;
        json.data.forEach(p => {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = `${p.title} (${p.thana}, ${p.district}) - ৳${p.base_rent}/mo`;
          opt.dataset.rent = p.base_rent;
          opt.dataset.service = p.service_charge;
          propSelect.appendChild(opt);
        });
      }
    } catch (err) {
      console.error('Error fetching property dropdown:', err);
    }
  }

  // Auto-populate rent when property selected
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

  // Load Leases Table
  async function loadLeases() {
    try {
      const res = await fetch('/api/leases');
      const json = await res.json();

      if (!json.success || !json.data) return;

      renderTable(json.data);
    } catch (err) {
      console.error('Error loading leases:', err);
    }
  }

  function renderTable(items) {
    tbody.innerHTML = '';
    countBadge.textContent = `${items.length} ${items.length === 1 ? 'Agreement' : 'Agreements'}`;

    if (items.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 40px; color: var(--color-text-muted);">
            No lease agreements drafted yet. Click "+ Draft New Lease Agreement" to create one.
          </td>
        </tr>
      `;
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
        <td>
          <strong style="color: var(--color-primary); font-family: monospace;">${l.agreement_number}</strong>
        </td>
        <td>
          <strong>${l.property_title}</strong>
          <div class="prop-info-sub">${l.property_location}</div>
        </td>
        <td>
          <div>${l.tenant_name}</div>
          <div class="prop-info-sub">${l.tenant_phone}</div>
        </td>
        <td>${durationStr}</td>
        <td style="font-weight: 700;">${formatBDT(l.monthly_rent)}</td>
        <td>${formatBDT(l.advance_amount)} (${l.advance_deposit_months || 2} mos)</td>
        <td>${statusBadge}</td>
        <td>
          <div class="action-buttons">
            <a href="/lease-view?id=${l.id}" class="btn-toggle" style="background: var(--color-accent-subtle); color: var(--color-primary); font-weight: 700;" title="Open legal document for printing or signing">
              📄 View Document
            </a>
          </div>
        </td>
      `;

      tbody.appendChild(tr);
    });
  }

  // Form submit
  if (leaseForm) {
    leaseForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const payload = {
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
      };

      try {
        const res = await fetch('/api/leases', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const json = await res.json();

        if (json.success) {
          alert(`✅ Lease Agreement Drafted Successfully!\n\nAgreement Reference: ${json.data.agreement_number}`);
          modal.style.display = 'none';
          leaseForm.reset();
          loadLeases();
          // Open the legal document
          window.location.href = `/lease-view?id=${json.data.id}`;
        } else {
          alert('Error: ' + (json.message || 'Failed to draft agreement'));
        }
      } catch (err) {
        console.error('Submission error:', err);
      }
    });
  }

  loadLeases();
});
