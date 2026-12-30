/**
 * NeerThikana - Admin Panel Client Script (XSS-safe & session-verified)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const esc = (v) => window.NeerSafe.escapeHtml(v);
  const safeUrl = (u) => window.NeerSafe.safeUrl(u);

  const identityEl = document.getElementById('admin-identity-name');
  const kpiTotalHomes = document.getElementById('kpi-total-homes');
  const kpiTotalUsers = document.getElementById('kpi-total-users');
  const kpiTotalReviews = document.getElementById('kpi-total-reviews');
  const kpiDistricts = document.getElementById('kpi-districts');
  const kpiRentVolume = document.getElementById('kpi-rent-volume');

  const searchInput = document.getElementById('admin-search-input');
  const districtFilter = document.getElementById('admin-district-filter');
  const categoryFilter = document.getElementById('admin-category-filter');
  const listingsTbody = document.getElementById('admin-listings-tbody');
  const listingsCountMeta = document.getElementById('admin-listings-count');
  const usersTbody = document.getElementById('admin-users-tbody');

  let allAdminProperties = [];

  // Populate admin identity strictly from verified server session
  const session = await window.NeerAuth.getSession();
  if (!session.authenticated || !session.user || session.user.role !== 'admin' || session.user.is_demo) {
    window.location.replace('/login?msg=' + encodeURIComponent('Administrator sign-in required') + '&redirect=' + encodeURIComponent('/admin'));
    return;
  }
  if (identityEl) {
    identityEl.textContent = `${session.user.full_name} (${session.user.email || 'admin'})`;
  }

  function formatBDT(amount) {
    return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
  }

  function formatCategory(cat) {
    switch (cat) {
      case 'family': return 'Family Flat';
      case 'bachelor_male': return 'Bachelor (Male)';
      case 'bachelor_female': return 'Bachelor (Female)';
      case 'sublet': return 'Sublet Room';
      default: return 'Rental Flat';
    }
  }

  async function loadStats() {
    try {
      const res = await fetch('/api/admin/stats');
      if (res.status === 401 || res.status === 403) {
        window.location.replace('/login');
        return;
      }
      const json = await res.json();
      if (json.success && json.data) {
        const d = json.data;
        if (kpiTotalHomes) kpiTotalHomes.textContent = d.total_properties;
        if (kpiTotalUsers) kpiTotalUsers.textContent = d.total_users;
        if (kpiTotalReviews) kpiTotalReviews.textContent = d.total_reviews;
        const reviewsLabel = document.getElementById('kpi-reviews-label');
        if (reviewsLabel) {
          reviewsLabel.textContent = `Reviews (${d.sample_reviews || 0} sample · ${d.verified_reviews || 0} verified)`;
        }
        const summaryEl = document.getElementById('admin-data-summary');
        if (summaryEl) {
          const avgTxt = d.average_reality_score !== null ? `${Number(d.average_reality_score).toFixed(1)}/5` : '—';
          const starTxt = d.average_overall_rating !== null ? `${Number(d.average_overall_rating).toFixed(1)}/5` : '—';
          summaryEl.textContent = `Reconciled totals: ${d.total_properties} properties (${d.available_properties} available) across ${d.unique_districts} districts · ${d.scored_properties} scored properties · ${d.total_reviews} reviews (${d.sample_reviews} sample, ${d.verified_reviews} verified) · Avg Reality Score ${avgTxt} · Avg Overall Star Rating ${starTxt}.`;
        }
        if (kpiDistricts) kpiDistricts.textContent = d.unique_districts;
        if (kpiRentVolume) {
          const mil = (Number(d.total_monthly_rent_volume || 0) / 1000000).toFixed(2);
          kpiRentVolume.textContent = `৳${mil}M`;
        }
      }
    } catch {
      console.error('Error loading admin stats');
    }
  }

  async function loadProperties() {
    try {
      const res = await fetch('/api/admin/properties');
      if (res.status === 401 || res.status === 403) return;
      const json = await res.json();
      if (json.success && json.data) {
        allAdminProperties = json.data;
        renderPropertiesTable();
      }
    } catch {
      if (listingsTbody) {
        listingsTbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:#991b1b;padding:20px;">Failed to load properties</td></tr>';
      }
    }
  }

  function renderPropertiesTable() {
    if (!listingsTbody) return;
    const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
    const dist = districtFilter ? districtFilter.value : 'all';
    const cat = categoryFilter ? categoryFilter.value : 'all';

    const filtered = allAdminProperties.filter(p => {
      if (q) {
        const inTitle = (p.title || '').toLowerCase().includes(q);
        const inDist = (p.district || '').toLowerCase().includes(q);
        const inThana = (p.thana || '').toLowerCase().includes(q);
        const inAddr = (p.area_address || '').toLowerCase().includes(q);
        const inId = String(p.id) === q;
        if (!inTitle && !inDist && !inThana && !inAddr && !inId) return false;
      }
      if (dist !== 'all' && (p.district || '').toLowerCase() !== dist.toLowerCase()) return false;
      if (cat !== 'all' && p.category !== cat) return false;
      return true;
    });

    if (listingsCountMeta) {
      listingsCountMeta.textContent = `Showing ${filtered.length} of ${allAdminProperties.length} listings`;
    }

    if (filtered.length === 0) {
      listingsTbody.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 36px; color: var(--color-text-muted);">No properties matched your search filter.</td></tr>';
      return;
    }

    listingsTbody.textContent = '';
    filtered.forEach(p => {
      const tr = document.createElement('tr');
      const pid = Number(p.id);
      tr.id = `admin-prop-row-${pid}`;

      const hasReviews = Number(p.review_count || 0) > 0;
      const ratingHtml = hasReviews
        ? `🛡️ ${esc(p.reality_score)}/5 · ⭐ ${esc(p.average_rating)}/5 (${esc(p.review_count)})`
        : '<span style="color:#94a3b8;">No Reality Score yet</span>';
      const statusPill = p.status === 'available'
        ? '<span class="badge-status status-available" style="padding:2px 8px;font-size:0.75rem;">Available</span>'
        : '<span class="badge-status status-rented" style="padding:2px 8px;font-size:0.75rem;">Rented</span>';

      tr.innerHTML = `
        <td style="font-weight: 800; color: #64748b;">#${esc(pid)}</td>
        <td>
          <img src="${esc(safeUrl(p.cover_image))}" alt="" class="admin-thumb" data-fallback="${esc(window.NeerSafe.DEFAULT_PROP_IMG)}" />
        </td>
        <td>
          <strong style="color: var(--color-primary); display: block; font-size: 0.92rem;">${esc(p.title)}</strong>
          <span style="font-size: 0.8rem; color: var(--color-text-muted);">📍 ${esc(p.thana)}, ${esc(p.district)}</span>
        </td>
        <td>
          <span style="font-size: 0.82rem; font-weight: 600;">${esc(formatCategory(p.category))}</span>
        </td>
        <td>
          <strong style="color: var(--color-primary); font-size: 0.95rem;">${esc(formatBDT(p.total_monthly_cost))}</strong>
          <span style="display:block; font-size:0.75rem; color:var(--color-text-muted);">Rent: ${esc(formatBDT(p.base_rent))}</span>
        </td>
        <td>
          <span style="font-size: 0.82rem; font-weight: 700; display:block;">${esc(p.landlord_name || 'Landlord')}</span>
          <small style="color: var(--color-text-muted);">${esc(p.landlord_phone || '')}</small>
        </td>
        <td>${statusPill}</td>
        <td style="font-size: 0.82rem; font-weight: 700;">${ratingHtml}</td>
        <td style="text-align: right; white-space: nowrap;">
          <a href="/property?id=${encodeURIComponent(pid)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" style="margin-right: 6px; padding: 4px 8px; font-size: 0.78rem;">
            👁️ View
          </a>
          <button type="button" class="btn-admin-del">🗑️ Delete</button>
        </td>
      `;

      const delBtn = tr.querySelector('.btn-admin-del');
      delBtn.addEventListener('click', () => deleteProperty(pid, p.title || ''));
      listingsTbody.appendChild(tr);
    });

    window.NeerSafe.bindImageFallbacks(listingsTbody);
  }

  async function deleteProperty(id, title) {
    const confirmed = confirm(`ADMIN ACTION CONFIRMATION:\n\nPermanently delete this listing?\n\nID: #${id}\nTitle: "${title}"`);
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/admin/properties/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        alert(`Listing #${id} successfully deleted.`);
        allAdminProperties = allAdminProperties.filter(p => Number(p.id) !== Number(id));
        renderPropertiesTable();
        loadStats();
      } else {
        alert('Failed to delete listing: ' + (json.message || 'Server error'));
      }
    } catch {
      alert('Error connecting to server to delete listing.');
    }
  }

  async function loadUsers() {
    try {
      const res = await fetch('/api/admin/users');
      if (res.status === 401 || res.status === 403) return;
      const json = await res.json();
      if (json.success && json.data) {
        renderUsersTable(json.data);
      }
    } catch {
      if (usersTbody) {
        usersTbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#991b1b;padding:20px;">Failed to load users</td></tr>';
      }
    }
  }

  function renderUsersTable(users) {
    if (!usersTbody) return;
    usersTbody.textContent = '';

    users.forEach(u => {
      const tr = document.createElement('tr');
      let roleBadge = '';
      if (u.role === 'admin') {
        roleBadge = '<span style="background:var(--color-primary);color:var(--color-bg);padding:3px 10px;border-radius:999px;font-size:0.74rem;font-weight:700;">ADMIN</span>';
      } else if (u.role === 'landlord') {
        roleBadge = '<span style="background:var(--color-accent-subtle);color:var(--color-accent-dark);padding:3px 10px;border-radius:999px;font-size:0.74rem;font-weight:700;border:1px solid var(--color-accent-border);">LANDLORD</span>';
      } else {
        roleBadge = '<span style="background:var(--color-secondary-subtle);color:var(--color-primary);padding:3px 10px;border-radius:999px;font-size:0.74rem;font-weight:700;border:1px solid var(--color-secondary-border);">TENANT</span>';
      }
      if (u.is_demo) {
        roleBadge += ' <span style="font-size:0.7rem;color:#64748b;">(Demo)</span>';
      }

      tr.innerHTML = `
        <td style="font-weight:800;color:var(--color-text-muted);">USR-${esc(u.id)}</td>
        <td><strong>${esc(u.full_name)}</strong></td>
        <td>${roleBadge}</td>
        <td>${esc(u.email || '—')}</td>
        <td>${esc(u.phone || '—')}</td>
        <td><span style="color:var(--color-success);font-weight:700;">● Active</span></td>
      `;
      usersTbody.appendChild(tr);
    });
  }

  if (searchInput) searchInput.addEventListener('input', renderPropertiesTable);
  if (districtFilter) districtFilter.addEventListener('change', renderPropertiesTable);
  if (categoryFilter) categoryFilter.addEventListener('change', renderPropertiesTable);

  loadStats();
  loadProperties();
  loadUsers();
});
