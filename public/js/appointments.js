/**
 * NeerThikana - Visit Appointments Script (XSS-safe & session-verified)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const esc = (v) => window.NeerSafe.escapeHtml(v);

  const grid = document.getElementById('appointments-grid');
  const countMeta = document.getElementById('appointments-count');
  const identityEl = document.getElementById('appts-user-identity');
  const modal = document.getElementById('booking-modal');
  const openModalBtn = document.getElementById('open-book-modal-btn');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const apptForm = document.getElementById('appointment-form');
  const propSelect = document.getElementById('modal-property-select');
  const visitDateInput = document.getElementById('modal-visit-date');

  const session = await window.NeerAuth.getSession();
  if (!session.authenticated || !session.user) {
    window.location.replace('/login?redirect=/appointments');
    return;
  }
  const currentUser = session.user;
  const isDemo = Boolean(currentUser.is_demo);
  if (identityEl) {
    identityEl.textContent = `${currentUser.full_name} (${currentUser.role})`;
  }
  if (openModalBtn && isDemo) {
    openModalBtn.disabled = true;
    openModalBtn.textContent = 'Demo account — read only';
    openModalBtn.style.opacity = '0.68';
  }

  const nameInput = document.getElementById('modal-tenant-name');
  const phoneInput = document.getElementById('modal-tenant-phone');
  if (nameInput && !nameInput.value) nameInput.value = currentUser.full_name || '';
  if (phoneInput && !phoneInput.value) phoneInput.value = currentUser.phone || '';

  if (visitDateInput) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    visitDateInput.min = tomorrow.toISOString().split('T')[0];
    visitDateInput.value = tomorrow.toISOString().split('T')[0];
  }

  const urlParams = new URLSearchParams(window.location.search);
  const bookPropId = urlParams.get('book_property_id');

  if (openModalBtn) openModalBtn.addEventListener('click', () => openModal());
  if (closeModalBtn) closeModalBtn.addEventListener('click', () => { modal.style.display = 'none'; });
  window.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });

  function openModal(preselectId) {
    if (isDemo) return;
    populatePropertySelect(preselectId);
    modal.style.display = 'flex';
  }

  async function populatePropertySelect(preselectId) {
    try {
      const res = await fetch('/api/properties');
      const json = await res.json();
      if (json.success && propSelect) {
        propSelect.innerHTML = '<option value="">Choose a rental property...</option>';
        json.data.forEach(p => {
          const opt = document.createElement('option');
          opt.value = p.id;
          const totalCost = Math.round(Number(p.total_monthly_cost || p.base_rent || 0)).toLocaleString('en-IN');
          opt.textContent = `${p.title} (${p.thana}, ${p.district}) - Total ৳${totalCost}/mo`;
          if (preselectId && Number(p.id) === parseInt(preselectId, 10)) opt.selected = true;
          propSelect.appendChild(opt);
        });
      }
    } catch {
      console.error('Error fetching property dropdown');
    }
  }

  async function loadAppointments() {
    try {
      const res = await fetch('/api/appointments');
      const json = await res.json();
      if (!json.success || !json.data) return;
      renderAppointments(json.data);
    } catch {
      console.error('Error loading appointments');
    }
  }

  function formatTimeSlot(slot) {
    switch (slot) {
      case 'morning': return '🌅 Morning (9:00 AM - 12:00 PM)';
      case 'afternoon': return '☀️ Afternoon (2:00 PM - 5:00 PM)';
      case 'evening': return '🌆 Evening (6:00 PM - 8:00 PM)';
      default: return slot || '';
    }
  }

  function renderAppointments(items) {
    grid.textContent = '';
    countMeta.textContent = `${items.length} ${items.length === 1 ? 'Visit' : 'Visits'} Scheduled`;

    if (items.length === 0) {
      const hint = isDemo
        ? 'Demo account is read-only — scheduling new visits is disabled in demo mode.'
        : 'Schedule your first physical apartment visit using the button above.';
      grid.innerHTML = `<div class="no-results"><div class="no-results-icon">📅</div><h3>No visit appointments found</h3><p>${hint}</p></div>`;
      return;
    }

    items.forEach(a => {
      const card = document.createElement('article');
      card.className = 'appointment-card';
      const dateObj = new Date(a.preferred_date);
      const formattedDate = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
      const isHost = String(a.landlord_id) === String(currentUser.id) || (currentUser.role === 'admin' && !currentUser.is_demo);

      let actionButtons = '';
      if (a.status === 'pending' && isHost) {
        actionButtons = `
          <button type="button" class="btn btn-primary btn-sm btn-accept" data-id="${esc(a.id)}">✓ Accept Visit</button>
          <button type="button" class="btn btn-secondary btn-sm btn-decline" data-id="${esc(a.id)}" style="color:var(--color-accent-dark); border-color:var(--color-accent-border);">✕ Decline</button>
        `;
      } else if (a.status === 'pending') {
        actionButtons = `<button type="button" class="btn btn-secondary btn-sm btn-cancel" data-id="${esc(a.id)}">Cancel Visit</button>`;
      } else if (a.status === 'accepted' && isHost) {
        actionButtons = `
          <button type="button" class="btn btn-secondary btn-sm btn-complete" data-id="${esc(a.id)}">Mark Completed</button>
          <a href="/messages?property_id=${encodeURIComponent(a.property_id)}" class="btn btn-secondary btn-sm">💬 Message</a>
        `;
      } else {
        actionButtons = `
          <a href="/messages?property_id=${encodeURIComponent(a.property_id)}" class="btn btn-secondary btn-sm">💬 Message</a>
          <a href="/property?id=${encodeURIComponent(a.property_id)}" class="btn btn-secondary btn-sm">View Flat</a>
        `;
      }

      card.innerHTML = `
        <div class="appt-top">
          <div>
            <h3 class="appt-title">${esc(a.property_title)}</h3>
            <p style="font-size: 0.82rem; color: var(--color-text-muted);">📍 ${esc(a.property_location)}</p>
          </div>
          <span class="status-pill ${esc(a.status)}">${esc(a.status)}</span>
        </div>
        <div class="appt-date-box">
          <div class="appt-date-icon">🗓️</div>
          <div class="appt-date-text">
            <strong>${esc(formattedDate)}</strong>
            <span>${esc(formatTimeSlot(a.time_slot))}</span>
          </div>
        </div>
        <div style="font-size: 0.85rem; margin-bottom: 8px;"><strong>Visitor:</strong> ${esc(a.tenant_name)} (${esc(a.tenant_phone)})</div>
        <div style="font-size: 0.85rem; margin-bottom: 12px;"><strong>Host Landlord:</strong> ${esc(a.landlord_name)} (${esc(a.landlord_phone)})</div>
        ${a.tenant_note ? '<div class="appt-note"></div>' : ''}
        <div class="appt-actions">${actionButtons}</div>
      `;
      if (a.tenant_note) card.querySelector('.appt-note').textContent = `"${a.tenant_note}"`;
      grid.appendChild(card);
    });

    grid.querySelectorAll('.btn-accept').forEach(btn => btn.addEventListener('click', () => updateStatus(btn.dataset.id, 'accepted')));
    grid.querySelectorAll('.btn-decline').forEach(btn => btn.addEventListener('click', () => updateStatus(btn.dataset.id, 'declined')));
    grid.querySelectorAll('.btn-complete').forEach(btn => btn.addEventListener('click', () => updateStatus(btn.dataset.id, 'completed')));
    grid.querySelectorAll('.btn-cancel').forEach(btn => btn.addEventListener('click', () => updateStatus(btn.dataset.id, 'cancelled')));
  }

  async function updateStatus(id, newStatus) {
    try {
      const res = await fetch(`/api/appointments/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      const json = await res.json();
      if (json.success) loadAppointments();
      else alert(json.message || 'Failed to update status.');
    } catch {
      console.error('Failed to update status');
    }
  }

  if (apptForm) {
    apptForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await fetch('/api/appointments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            property_id: propSelect.value,
            tenant_phone: document.getElementById('modal-tenant-phone').value.trim(),
            preferred_date: visitDateInput.value,
            time_slot: document.getElementById('modal-time-slot').value,
            tenant_note: document.getElementById('modal-note').value.trim()
          })
        });
        const json = await res.json();
        if (json.success) {
          alert('Visit scheduled successfully!');
          modal.style.display = 'none';
          apptForm.reset();
          loadAppointments();
        } else {
          alert('Error: ' + (json.message || 'Failed to book visit'));
        }
      } catch {
        console.error('Booking error');
      }
    });
  }

  if (bookPropId) openModal(bookPropId);
  loadAppointments();
});
