/**
 * NeerThikana - Landlord Inventory Management Script (XSS-safe & session-verified)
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

document.addEventListener('DOMContentLoaded', async () => {
  const esc = (v) => window.NeerSafe.escapeHtml(v);
  const safeUrl = (u) => window.NeerSafe.safeUrl(u);

  const session = await window.NeerAuth.getSession();
  const isDemo = Boolean(session.authenticated && session.user && session.user.is_demo);

  if (isDemo) {
    const addBtn = document.querySelector('.dashboard-header a[href="/post-property"]');
    if (addBtn) {
      addBtn.setAttribute('aria-disabled', 'true');
      addBtn.style.opacity = '0.55';
      addBtn.style.pointerEvents = 'none';
      addBtn.textContent = 'Demo account — read only';
    }
    const header = document.querySelector('.dashboard-header');
    if (header && !document.getElementById('demo-inv-notice')) {
      const banner = document.createElement('div');
      banner.id = 'demo-inv-notice';
      banner.style.cssText = 'margin:0 0 18px 0;padding:12px 16px;border-radius:10px;background:#fef3c7;border:1px solid #fcd34d;color:#92400e;font-size:0.88rem;';
      banner.textContent = 'Read-only Demo Landlord session: inventory changes (add, status toggle, delete) are disabled for demo accounts and cannot modify persisted data.';
      header.insertAdjacentElement('afterend', banner);
    }
  }

  const tbody = document.getElementById('inventory-tbody');
  const countBadge = document.getElementById('inventory-count-badge');
  const statTotal = document.getElementById('stat-total');
  const statAvailable = document.getElementById('stat-available');
  const statRented = document.getElementById('stat-rented');
  const statRevenue = document.getElementById('stat-revenue');

  async function loadInventory() {
    try {
      const res = await fetch('/api/landlord/inventory');
      if (res.status === 401) {
        window.location.replace('/login?redirect=/inventory');
        return;
      }
      if (res.status === 403) {
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:40px;color:#991b1b;">Access denied: Landlord or Admin role required.</td></tr>';
        }
        return;
      }
      const json = await res.json();
      if (json.success) {
        if (statTotal) statTotal.textContent = json.stats.total;
        if (statAvailable) statAvailable.textContent = json.stats.available;
        if (statRented) statRented.textContent = json.stats.rented;
        if (statRevenue) statRevenue.textContent = formatBDT(json.stats.total_monthly_expected_revenue);
        if (countBadge) countBadge.textContent = `${json.data.length} Properties in Inventory`;
        renderTable(json.data);
      }
    } catch {
      console.error('Error fetching inventory');
    }
  }

  function renderTable(items) {
    if (!tbody) return;
    tbody.textContent = '';

    if (items.length === 0) {
      if (isDemo) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 40px; color: var(--color-text-muted);">No sample properties in this demo inventory. Adding listings is disabled in read-only demo mode.</td></tr>';
      } else {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 40px; color: var(--color-text-muted);">No properties found in your inventory. <a href="/post-property" style="color: var(--color-primary); font-weight: 700; margin-left: 6px;">Add your first property now &rarr;</a></td></tr>';
      }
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
            <img src="${esc(safeUrl(p.cover_image))}" alt="" class="prop-thumb" data-fallback="${esc(window.NeerSafe.DEFAULT_PROP_IMG)}" />
            <div>
              <a href="/property?id=${encodeURIComponent(p.id)}" class="prop-info-title">${esc(p.title)}</a>
              <span class="prop-info-sub">${esc(p.bedrooms)} Beds • ${esc(p.bathrooms)} Baths • ${esc(p.size_sqft)} sqft • ${p.gas_type === 'titas_line' ? 'Titas Gas' : 'LPG Cylinder'}</span>
            </div>
          </div>
        </td>
        <td>
          <strong>${esc(p.district || 'Dhaka')} (${esc(p.thana)})</strong>
          <div class="prop-info-sub" style="max-width: 180px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">${esc(p.area_address)}</div>
        </td>
        <td><span class="spec-tag">${esc(formatCategory(p.category))}</span></td>
        <td style="font-weight: 700;">${esc(formatBDT(p.base_rent))}</td>
        <td style="font-weight: 850; color: var(--color-primary);">${esc(formatBDT(p.total_monthly_cost))}<span style="font-size: 0.75rem; font-weight: normal; color: var(--color-text-muted);">/mo</span></td>
        <td>${statusBadge}</td>
        <td>
          <div class="action-buttons">
            <button type="button" class="btn-toggle" data-id="${esc(p.id)}" data-next="${esc(nextStatus)}" title="Change availability status" ${isDemo ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : ''}>${esc(isDemo ? 'Read only' : toggleActionText)}</button>
            <a href="/property?id=${encodeURIComponent(p.id)}" class="btn-toggle" title="View live page">View</a>
            <button type="button" class="btn-delete" data-id="${esc(p.id)}" title="Remove listing" ${isDemo ? 'disabled style="opacity:0.55;cursor:not-allowed;"' : ''}>Delete</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    window.NeerSafe.bindImageFallbacks(tbody);

    tbody.querySelectorAll('.btn-toggle[data-next]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const nextStatus = btn.getAttribute('data-next');
        try {
          const res = await fetch(`/api/landlord/properties/${encodeURIComponent(id)}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: nextStatus })
          });
          const json = await res.json();
          if (json.success) loadInventory();
          else alert(json.message || 'Failed to update status.');
        } catch {
          console.error('Failed to update status');
        }
      });
    });

    tbody.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        if (!confirm('Are you sure you want to remove this property from your inventory?')) return;
        try {
          const res = await fetch(`/api/landlord/properties/${encodeURIComponent(id)}`, { method: 'DELETE' });
          const json = await res.json();
          if (json.success) loadInventory();
          else alert(json.message || 'Failed to delete property.');
        } catch {
          console.error('Failed to delete property');
        }
      });
    });
  }

  loadInventory();
});
