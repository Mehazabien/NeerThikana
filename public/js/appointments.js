/**
 * NeerThikana - Visit Appointments Script
 * Implements Feature 4: Visit scheduling, landlord approvals, and status tracking
 */

document.addEventListener('DOMContentLoaded', () => {
  let currentRole = 'all'; // 'all', 'landlord', 'tenant'
  let appointmentsData = [];

  const grid = document.getElementById('appointments-grid');
  const countMeta = document.getElementById('appointments-count');
  const roleAllBtn = document.getElementById('appt-role-all');
  const roleLandlordBtn = document.getElementById('appt-role-landlord');
  const roleTenantBtn = document.getElementById('appt-role-tenant');

  const modal = document.getElementById('booking-modal');
  const openModalBtn = document.getElementById('open-book-modal-btn');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const apptForm = document.getElementById('appointment-form');
  const propSelect = document.getElementById('modal-property-select');
  const visitDateInput = document.getElementById('modal-visit-date');

  // Set minimum date to tomorrow
  if (visitDateInput) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    visitDateInput.min = tomorrow.toISOString().split('T')[0];
    visitDateInput.value = tomorrow.toISOString().split('T')[0];
  }

  // Check URL parameters (e.g. ?book_property_id=1)
  const urlParams = new URLSearchParams(window.location.search);
  const bookPropId = urlParams.get('book_property_id');

  // Role switching
  [roleAllBtn, roleLandlordBtn, roleTenantBtn].forEach(btn => {
    btn.addEventListener('click', () => {
      [roleAllBtn, roleLandlordBtn, roleTenantBtn].forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentRole = btn.getAttribute('data-role');
      loadAppointments();
    });
  });

  // Modal open / close
  if (openModalBtn) {
    openModalBtn.addEventListener('click', () => {
      openModal();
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

  function openModal(preselectId) {
    populatePropertySelect(preselectId);
    modal.style.display = 'flex';
  }

  async function populatePropertySelect(preselectId) {
    try {
      const res = await fetch('/api/properties');
      const json = await res.json();
      if (json.success && propSelect) {
        propSelect.innerHTML = `<option value="">Choose a rental property...</option>`;
        json.data.forEach(p => {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = `${p.title} (${p.thana}, ${p.district}) - ৳${p.base_rent}/mo`;
          if (preselectId && p.id === parseInt(preselectId, 10)) {
            opt.selected = true;
          }
          propSelect.appendChild(opt);
        });
      }
    } catch (err) {
      console.error('Error fetching property dropdown:', err);
    }
  }

  // Load appointments
  async function loadAppointments() {
    try {
      let url = '/api/appointments';
      if (currentRole !== 'all') {
        url += `?role=${currentRole}&user_id=${currentRole === 'landlord' ? 1 : 4}`;
      }

      const res = await fetch(url);
      const json = await res.json();

      if (!json.success || !json.data) return;

      appointmentsData = json.data;
      renderAppointments(appointmentsData);
    } catch (err) {
      console.error('Error loading appointments:', err);
    }
  }

  function formatTimeSlot(slot) {
    switch (slot) {
      case 'morning': return '🌅 Morning (9:00 AM - 12:00 PM)';
      case 'afternoon': return '☀️ Afternoon (2:00 PM - 5:00 PM)';
      case 'evening': return '🌆 Evening (6:00 PM - 8:00 PM)';
      default: return slot;
    }
  }

  function renderAppointments(items) {
    grid.innerHTML = '';
    countMeta.textContent = `${items.length} ${items.length === 1 ? 'Visit' : 'Visits'} Scheduled`;

    if (items.length === 0) {
      grid.innerHTML = `
        <div class="no-results">
          <div class="no-results-icon">📅</div>
          <h3>No visit appointments found</h3>
          <p>Schedule your first physical apartment visit using the button above.</p>
        </div>
      `;
      return;
    }

    items.forEach(a => {
      const card = document.createElement('article');
      card.className = 'appointment-card';

      const dateObj = new Date(a.preferred_date);
      const formattedDate = dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

      // Action buttons based on role and status
      let actionButtons = '';
      if (a.status === 'pending') {
        actionButtons = `
          <button class="btn btn-primary btn-sm btn-accept" data-id="${a.id}">
            ✓ Accept Visit
          </button>
          <button class="btn btn-secondary btn-sm btn-decline" data-id="${a.id}" style="color:var(--color-accent-dark); border-color:var(--color-accent-border);">
            ✕ Decline
          </button>
        `;
      } else if (a.status === 'accepted') {
        actionButtons = `
          <button class="btn btn-secondary btn-sm btn-complete" data-id="${a.id}">
            Mark Completed
          </button>
          <a href="/messages?property_id=${a.property_id}" class="btn btn-secondary btn-sm">
            💬 Message
          </a>
        `;
      } else {
        actionButtons = `
          <a href="/messages?property_id=${a.property_id}" class="btn btn-secondary btn-sm">
            💬 Message
          </a>
          <a href="/property?id=${a.property_id}" class="btn btn-secondary btn-sm">
            View Flat
          </a>
        `;
      }

      card.innerHTML = `
        <div class="appt-top">
          <div>
            <h3 class="appt-title">${a.property_title}</h3>
            <p style="font-size: 0.82rem; color: var(--color-text-muted);">📍 ${a.property_location}</p>
          </div>
          <span class="status-pill ${a.status}">${a.status}</span>
        </div>

        <div class="appt-date-box">
          <div class="appt-date-icon">🗓️</div>
          <div class="appt-date-text">
            <strong>${formattedDate}</strong>
            <span>${formatTimeSlot(a.time_slot)}</span>
          </div>
        </div>

        <div style="font-size: 0.85rem; margin-bottom: 8px;">
          <strong>Visitor:</strong> ${a.tenant_name} (${a.tenant_phone})
        </div>

        <div style="font-size: 0.85rem; margin-bottom: 12px;">
          <strong>Host Landlord:</strong> ${a.landlord_name} (${a.landlord_phone})
        </div>

        ${a.tenant_note ? `<div class="appt-note">"${a.tenant_note}"</div>` : ''}

        <div class="appt-actions">
          ${actionButtons}
        </div>
      `;

      grid.appendChild(card);
    });

    // Attach Action Listeners
    document.querySelectorAll('.btn-accept').forEach(btn => {
      btn.addEventListener('click', () => updateStatus(btn.dataset.id, 'accepted'));
    });
    document.querySelectorAll('.btn-decline').forEach(btn => {
      btn.addEventListener('click', () => updateStatus(btn.dataset.id, 'declined'));
    });
    document.querySelectorAll('.btn-complete').forEach(btn => {
      btn.addEventListener('click', () => updateStatus(btn.dataset.id, 'completed'));
    });
  }

  async function updateStatus(id, newStatus) {
    try {
      const res = await fetch(`/api/appointments/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      const json = await res.json();
      if (json.success) {
        loadAppointments();
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  }

  // Form Submission
  if (apptForm) {
    apptForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const payload = {
        property_id: propSelect.value,
        tenant_name: document.getElementById('modal-tenant-name').value.trim(),
        tenant_phone: document.getElementById('modal-tenant-phone').value.trim(),
        preferred_date: visitDateInput.value,
        time_slot: document.getElementById('modal-time-slot').value,
        tenant_note: document.getElementById('modal-note').value.trim()
      };

      try {
        const res = await fetch('/api/appointments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const json = await res.json();

        if (json.success) {
          alert('✅ Visit Scheduled Successfully!\n\nThe property owner has received your request.');
          modal.style.display = 'none';
          apptForm.reset();
          loadAppointments();
        } else {
          alert('Error: ' + (json.message || 'Failed to book visit'));
        }
      } catch (err) {
        console.error('Booking error:', err);
      }
    });
  }

  // If navigated with book_property_id
  if (bookPropId) {
    openModal(bookPropId);
  }

  loadAppointments();
});
