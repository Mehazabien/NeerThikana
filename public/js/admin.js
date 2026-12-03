/**
 * NeerThikana - Admin Panel Client Script
 * Implements Feature 3: Statistics, Listing Management, User Directory, and Deletion of Bad Listings
 */

document.addEventListener('DOMContentLoaded', () => {
  let allAdminProperties = [];
  let allAdminUsers = [];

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

  // Load KPI Stats
  async function loadStats() {
    try {
      const res = await fetch('/api/admin/stats');
      const json = await res.json();

      if (json.success && json.data) {
        const d = json.data;
        if (kpiTotalHomes) kpiTotalHomes.textContent = d.total_properties;
        if (kpiTotalUsers) kpiTotalUsers.textContent = d.total_users;
        if (kpiTotalReviews) kpiTotalReviews.textContent = d.total_reviews;
        if (kpiDistricts) kpiDistricts.textContent = d.unique_districts;
        if (kpiRentVolume) {
          const mil = (d.total_monthly_rent_volume / 1000000).toFixed(2);
          kpiRentVolume.textContent = `৳${mil}M`;
        }
      }
    } catch (err) {
      console.error('Error loading admin stats:', err);
    }
  }

  // Load All Properties for Admin Table
  async function loadProperties() {
    try {
      const res = await fetch('/api/admin/properties');
      const json = await res.json();

      if (json.success && json.data) {
        allAdminProperties = json.data;
        renderPropertiesTable();
      }
    } catch (err) {
      console.error('Error loading admin properties:', err);
      if (listingsTbody) {
        listingsTbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:red;padding:20px;">Failed to load properties</td></tr>`;
      }
    }
  }

  // Render filtered properties
  function renderPropertiesTable() {
    const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
    const dist = districtFilter ? districtFilter.value : 'all';
    const cat = categoryFilter ? categoryFilter.value : 'all';

    const filtered = allAdminProperties.filter(p => {
      // Keyword search
      if (q) {
        const inTitle = (p.title || '').toLowerCase().includes(q);
        const inDist = (p.district || '').toLowerCase().includes(q);
        const inThana = (p.thana || '').toLowerCase().includes(q);
        const inAddr = (p.area_address || '').toLowerCase().includes(q);
        const inId = String(p.id) === q;
        if (!inTitle && !inDist && !inThana && !inAddr && !inId) return false;
      }

      // District
      if (dist !== 'all') {
        if ((p.district || '').toLowerCase() !== dist.toLowerCase()) return false;
      }

      // Category
      if (cat !== 'all') {
        if (p.category !== cat) return false;
      }

      return true;
    });

    if (listingsCountMeta) {
      listingsCountMeta.textContent = `Showing ${filtered.length} of ${allAdminProperties.length} listings`;
    }

    if (filtered.length === 0) {
      listingsTbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 36px; color: var(--color-text-muted);">
            No properties matched your search filter.
          </td>
        </tr>
      `;
      return;
    }

    listingsTbody.innerHTML = '';
    filtered.forEach(p => {
      const tr = document.createElement('tr');
      tr.id = `admin-prop-row-${p.id}`;

      const ratingText = p.average_rating ? `⭐ ${p.average_rating} (${p.review_count})` : '<span style="color:#94a3b8;">No reviews</span>';
      const statusPill = p.status === 'available'
        ? `<span class="badge-status status-available" style="padding:2px 8px;font-size:0.75rem;">Available</span>`
        : `<span class="badge-status status-rented" style="padding:2px 8px;font-size:0.75rem;">Rented</span>`;

      tr.innerHTML = `
        <td style="font-weight: 800; color: #64748b;">#${p.id}</td>
        <td>
          <img src="${p.cover_image}" alt="" class="admin-thumb" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80';" />
        </td>
        <td>
          <strong style="color: var(--color-primary); display: block; font-size: 0.92rem;">${p.title}</strong>
          <span style="font-size: 0.8rem; color: var(--color-text-muted);">📍 ${p.thana}, ${p.district}</span>
        </td>
        <td>
          <span style="font-size: 0.82rem; font-weight: 600;">${formatCategory(p.category)}</span>
        </td>
        <td>
          <strong style="color: var(--color-primary); font-size: 0.95rem;">${formatBDT(p.total_monthly_cost)}</strong>
          <span style="display:block; font-size:0.75rem; color:var(--color-text-muted);">Rent: ${formatBDT(p.base_rent)}</span>
        </td>
        <td>
          <span style="font-size: 0.82rem; font-weight: 700; display:block;">${p.landlord_name || 'Landlord'}</span>
          <small style="color: var(--color-text-muted);">${p.landlord_phone || ''}</small>
        </td>
        <td>${statusPill}</td>
        <td style="font-size: 0.82rem; font-weight: 700;">${ratingText}</td>
        <td style="text-align: right; white-space: nowrap;">
          <a href="/property?id=${p.id}" target="_blank" class="btn btn-secondary btn-sm" style="margin-right: 6px; padding: 4px 8px; font-size: 0.78rem;">
            👁️ View
          </a>
          <button type="button" class="btn-admin-del" data-id="${p.id}" data-title="${p.title}">
            🗑️ Delete
          </button>
        </td>
      `;

      // Delete action listener
      const delBtn = tr.querySelector('.btn-admin-del');
      delBtn.addEventListener('click', () => {
        deleteProperty(p.id, p.title);
      });

      listingsTbody.appendChild(tr);
    });
  }

  // Delete Property function
  async function deleteProperty(id, title) {
    const confirmed = confirm(`⚠️ ADMIN ACTION CONFIRMATION:\n\nAre you sure you want to permanently delete this listing?\n\nID: #${id}\nTitle: "${title}"\n\nThis will remove it from all search filters, maps, and inventory.`);
    if (!confirmed) return;

    try {
      const res = await fetch(`/api/admin/properties/${id}`, {
        method: 'DELETE'
      });
      const json = await res.json();

      if (json.success) {
        alert(`✅ Listing #${id} successfully deleted from NeerThikana.`);
        // Remove from local list
        allAdminProperties = allAdminProperties.filter(p => p.id !== id);
        renderPropertiesTable();
        loadStats(); // refresh KPI counts
      } else {
        alert('Failed to delete listing: ' + (json.message || 'Server error'));
      }
    } catch (err) {
      console.error('Error deleting property:', err);
      alert('Error connecting to server to delete listing.');
    }
  }

  // Load Users Directory
  async function loadUsers() {
    try {
      const res = await fetch('/api/admin/users');
      const json = await res.json();

      if (json.success && json.data) {
        allAdminUsers = json.data;
        renderUsersTable(allAdminUsers);
      }
    } catch (err) {
      console.error('Error loading users:', err);
      if (usersTbody) {
        usersTbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:red;padding:20px;">Failed to load users</td></tr>`;
      }
    }
  }

  function renderUsersTable(users) {
    if (!usersTbody) return;
    usersTbody.innerHTML = '';

    users.forEach(u => {
      const tr = document.createElement('tr');
      let roleBadge = '';
      if (u.role === 'admin') {
        roleBadge = `<span style="background:var(--color-primary);color:var(--color-bg);padding:3px 10px;border-radius:999px;font-size:0.74rem;font-weight:700;">SUPER ADMIN</span>`;
      } else if (u.role === 'landlord') {
        roleBadge = `<span style="background:var(--color-accent-subtle);color:var(--color-accent-dark);padding:3px 10px;border-radius:999px;font-size:0.74rem;font-weight:700;border:1px solid var(--color-accent-border);">LANDLORD</span>`;
      } else {
        roleBadge = `<span style="background:var(--color-secondary-subtle);color:var(--color-primary);padding:3px 10px;border-radius:999px;font-size:0.74rem;font-weight:700;border:1px solid var(--color-secondary-border);">VERIFIED TENANT</span>`;
      }

      tr.innerHTML = `
        <td style="font-weight:800;color:var(--color-text-muted);">USR-${u.id}</td>
        <td><strong>${u.full_name}</strong></td>
        <td>${roleBadge}</td>
        <td>${u.email}</td>
        <td>${u.phone}</td>
        <td><span style="color:var(--color-success);font-weight:700;">● Active</span></td>
      `;
      usersTbody.appendChild(tr);
    });
  }

  // Filter input listeners
  if (searchInput) searchInput.addEventListener('input', renderPropertiesTable);
  if (districtFilter) districtFilter.addEventListener('change', renderPropertiesTable);
  if (categoryFilter) categoryFilter.addEventListener('change', renderPropertiesTable);

  // Initial loads
  loadStats();
  loadProperties();
  loadUsers();
});
