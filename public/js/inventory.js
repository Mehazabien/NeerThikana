/**
 * NeerThikana - Landlord Inventory Management Script
 * Implements Feature 1: Inventory health, status toggling, and listing deletion
 */

function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

function formatCategory(cat) {
  switch (cat) {
    case 'family': return 'Family Flat';
    case 'bachelor_male': return 'Bachelor Mess (Male)';
    case 'bachelor_female': return 'Bachelor Sublet';
    case 'sublet': return 'Sublet Room';
    default: return 'Rental Flat';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('inventory-tbody');
  const countBadge = document.getElementById('inventory-count-badge');
  const statTotal = document.getElementById('stat-total');
  const statAvailable = document.getElementById('stat-available');
  const statRented = document.getElementById('stat-rented');
  const statRevenue = document.getElementById('stat-revenue');

  async function loadInventory() {
    try {
      const res = await fetch('/api/landlord/inventory');
      const json = await res.json();

      if (json.success) {
        // Update Stats
        if (statTotal) statTotal.textContent = json.stats.total;
        if (statAvailable) statAvailable.textContent = json.stats.available;
        if (statRented) statRented.textContent = json.stats.rented;
        if (statRevenue) statRevenue.textContent = formatBDT(json.stats.total_monthly_expected_revenue);
        if (countBadge) countBadge.textContent = `${json.data.length} Properties in Inventory`;

        renderTable(json.data);
      }
    } catch (err) {
      console.error('Error fetching inventory:', err);
    }
  }

  function renderTable(items) {
    if (!tbody) return;
    tbody.innerHTML = '';

    if (items.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 40px; color: var(--color-text-muted);">
            No properties found in your inventory. 
            <a href="/post-property" style="color: var(--color-primary); font-weight: 700; margin-left: 6px;">Add your first property now &rarr;</a>
          </td>
        </tr>
      `;
      return;
    }

    items.forEach(p => {
      const isAvailable = p.status === 'available';
      const statusBadge = isAvailable
        ? '<span class="badge-status status-available">● Available</span>'
        : '<span class="badge-status status-rented">● Rented</span>';

      const toggleActionText = isAvailable ? 'Mark as Rented' : 'Mark as Available';
      const nextStatus = isAvailable ? 'rented' : 'available';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <div class="prop-cell">
            <img src="${p.cover_image}" alt="" class="prop-thumb" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80';" />
            <div>
              <a href="/property?id=${p.id}" class="prop-info-title">${p.title}</a>
              <span class="prop-info-sub">${p.bedrooms} Beds • ${p.bathrooms} Baths • ${p.size_sqft} sqft • ${p.gas_type === 'titas_line' ? 'Titas Gas' : 'LPG Cylinder'}</span>
            </div>
          </div>
        </td>
        <td>
          <strong>${p.district || 'Dhaka'} (${p.thana})</strong>
          <div class="prop-info-sub" style="max-width: 180px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${p.area_address}</div>
        </td>
        <td>
          <span class="spec-tag">${formatCategory(p.category)}</span>
        </td>
        <td style="font-weight: 700;">${formatBDT(p.base_rent)}</td>
        <td style="font-weight: 850; color: var(--color-primary);">
          ${formatBDT(p.total_monthly_cost)}<span style="font-size: 0.75rem; font-weight: normal; color: var(--color-text-muted);">/mo</span>
        </td>
        <td>${statusBadge}</td>
        <td>
          <div class="action-buttons">
            <button class="btn-toggle" data-id="${p.id}" data-next="${nextStatus}" title="Change availability status">
              ${toggleActionText}
            </button>
            <a href="/property?id=${p.id}" class="btn-toggle" title="View live page">
              View
            </a>
            <button class="btn-delete" data-id="${p.id}" title="Remove listing">
              Delete
            </button>
          </div>
        </td>
      `;

      tbody.appendChild(tr);
    });

    // Attach Toggle Status Listeners
    document.querySelectorAll('.btn-toggle[data-next]').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = e.target.getAttribute('data-id');
        const nextStatus = e.target.getAttribute('data-next');
        try {
          const res = await fetch(`/api/landlord/properties/${id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: nextStatus })
          });
          const json = await res.json();
          if (json.success) {
            loadInventory();
          }
        } catch (err) {
          console.error('Failed to update status:', err);
        }
      });
    });

    // Attach Delete Listeners
    document.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = e.target.getAttribute('data-id');
        if (confirm('Are you sure you want to remove this property from your inventory?')) {
          try {
            const res = await fetch(`/api/landlord/properties/${id}`, {
              method: 'DELETE'
            });
            const json = await res.json();
            if (json.success) {
              loadInventory();
            }
          } catch (err) {
            console.error('Failed to delete property:', err);
          }
        }
      });
    });
  }

  loadInventory();
});
