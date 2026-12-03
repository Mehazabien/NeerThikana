/**
 * NeerThikana - Homepage Script
 * Fetches real property data from backend REST API and renders listings
 */

// Helper: Format BDT currency
function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

// Helper: Render Reality Score Badge (Green 4.0+, Amber 3.0-3.9, Red <3.0)
function renderRealityBadge(score, isOverlay = true) {
  if (score === null || score === undefined || isNaN(Number(score))) return '';
  const num = Number(score);
  const tier = num >= 4.0 ? 'reality-green' : (num >= 3.0 ? 'reality-amber' : 'reality-red');
  const posClass = isOverlay ? 'reality-badge-overlay' : 'reality-badge-inline';
  return `<span class="reality-badge ${tier} ${posClass}" title="Verified Tenant Living-Condition Score: ${num.toFixed(1)}/5">🛡️ Reality ${num.toFixed(1)}/5</span>`;
}

// Category Human Formatter
function formatCategory(cat) {
  switch (cat) {
    case 'family': return 'Family Flat';
    case 'bachelor_male': return 'Bachelor Mess (Male)';
    case 'bachelor_female': return 'Bachelor Sublet (Female)';
    case 'sublet': return 'Sublet Room';
    default: return 'Rental Flat';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const listingsGrid = document.getElementById('listings-grid');
  const resultsCount = document.getElementById('results-count');
  const heroSearchForm = document.getElementById('hero-search-form');
  const thanaSelect = document.getElementById('search-thana');
  const maxCostSelect = document.getElementById('search-max-cost');
  const categorySelect = document.getElementById('search-category');
  const resetBtn = document.getElementById('reset-btn');
  const mobileToggle = document.getElementById('mobile-toggle');
  const navMenu = document.getElementById('nav-menu');

  // Mobile menu toggle
  if (mobileToggle && navMenu) {
    mobileToggle.addEventListener('click', () => {
      navMenu.classList.toggle('nav-open');
    });
  }

  // Fetch properties from backend API
  async function loadProperties(filters = {}) {
    if (listingsGrid) {
      listingsGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 40px;">
          <p style="color: var(--color-primary); font-weight: 700;">Loading rental accommodations across Bangladesh...</p>
        </div>
      `;
    }

    try {
      const params = new URLSearchParams();
      if (filters.thana && filters.thana !== 'all') params.append('thana', filters.thana);
      if (filters.max_total_cost) params.append('max_total_cost', filters.max_total_cost);
      if (filters.category && filters.category !== 'all') params.append('category', filters.category);

      const res = await fetch(`/api/properties?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        renderListings(json.data);
      } else {
        showError('Failed to load listings.');
      }
    } catch (err) {
      console.error('API Error:', err);
      showError('Could not connect to server. Please verify server is running.');
    }
  }

  function showError(msg) {
    if (listingsGrid) {
      listingsGrid.innerHTML = `
        <div class="no-results">
          <div class="no-results-icon">⚠️</div>
          <h3>${msg}</h3>
          <p>Please check your connection and try again.</p>
        </div>
      `;
    }
  }

  // Render cards into grid
  function renderListings(items) {
    if (!listingsGrid) return;
    listingsGrid.innerHTML = '';

    if (items.length === 0) {
      listingsGrid.innerHTML = `
        <div class="no-results">
          <div class="no-results-icon">🔍</div>
          <h3>No matching homes found</h3>
          <p>No properties match this budget or criteria. Try increasing your max total cost limit.</p>
          <button id="inline-reset-btn" class="btn btn-secondary">Clear Search Filters</button>
        </div>
      `;
      const inlineReset = document.getElementById('inline-reset-btn');
      if (inlineReset) inlineReset.addEventListener('click', resetSearch);
      if (resultsCount) resultsCount.textContent = '0 properties found';
      return;
    }

    if (resultsCount) {
      resultsCount.textContent = `Showing ${items.length} ${items.length === 1 ? 'property' : 'properties'} across Bangladesh`;
    }

    items.forEach(item => {
      const baseRent = Number(item.base_rent);
      const serviceCharge = Number(item.service_charge);
      const gas = Number(item.est_gas_bill);
      const water = Number(item.est_water_bill);
      const electricity = Number(item.est_electricity_bill);
      const totalCost = Number(item.total_monthly_cost || (baseRent + serviceCharge + gas + water + electricity));
      const totalUtilityEstimate = serviceCharge + gas + water + electricity;

      const isBachelor = item.category.includes('bachelor');
      const gasBadgeText = item.gas_type === 'titas_line' ? 'Titas Line Gas' : 'LPG Cylinder';
      const gasBadgeClass = item.gas_type === 'titas_line' ? 'tag-titas' : 'tag-lpg';
      const districtTag = item.district && item.district !== item.thana ? `${item.thana}, ${item.district}` : item.thana;

      const card = document.createElement('article');
      card.className = 'listing-card';
      card.innerHTML = `
        <div class="card-image-wrap">
          <img src="${item.cover_image}" alt="${item.title}" class="card-image" loading="lazy" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80';" />
          <span class="card-badge ${isBachelor ? 'badge-bachelor' : ''}">${formatCategory(item.category)}</span>
          ${renderRealityBadge(item.reality_score, true)}
          <span class="area-tag">📍 ${districtTag}</span>
        </div>

        <div class="card-content">
          <h3 class="card-title" title="${item.title}">${item.title}</h3>
          <p class="card-address">${item.area_address}</p>

          <!-- Visual Hero of Every Card: Total Monthly Cost -->
          <div class="total-cost-box">
            <div class="total-label-wrap">
              <span class="total-title">Total Monthly Cost</span>
              <span class="total-subtitle">Rent + All Utilities</span>
            </div>
            <div class="total-amount">${formatBDT(totalCost)}<span class="per-mo">/mo</span></div>
          </div>

          <div class="card-features">
            <span class="feature-item"><strong>🛏️ ${item.bedrooms}</strong> Beds</span>
            <span class="feature-item"><strong>🚿 ${item.bathrooms}</strong> Baths</span>
            <span class="feature-item"><strong>📐 ${item.size_sqft}</strong> sqft</span>
            <span class="feature-item"><strong>🏢 ${item.floor_number}F</strong></span>
          </div>

          <!-- Bangladesh Spec Badges -->
          <div class="card-tags">
            <span class="spec-tag ${gasBadgeClass}">${gasBadgeText}</span>
            ${item.has_lift ? '<span class="spec-tag tag-lift">Lift Available</span>' : '<span class="spec-tag">Walk-up</span>'}
            ${item.bachelor_allowed ? '<span class="spec-tag" style="background:var(--color-secondary-subtle);color:var(--color-primary);border-color:var(--color-secondary-border);">Bachelor OK</span>' : ''}
          </div>

          <!-- Compact Cost Breakdown -->
          <div class="cost-breakdown">
            <div class="cost-row">
              <span class="cost-label">Base Monthly Rent</span>
              <span class="cost-value rent-val">${formatBDT(baseRent)}</span>
            </div>
            <div class="cost-row">
              <span class="cost-label" title="Service charge + Gas + Water + Electricity">
                Est. Utilities & Service
              </span>
              <span class="cost-value utility-val">+ ${formatBDT(totalUtilityEstimate)}</span>
            </div>
          </div>

          <div class="card-action">
            <a href="/property?id=${item.id}" class="btn btn-primary btn-block">
              View Details & Cost Breakdown
            </a>
          </div>
        </div>
      `;

      listingsGrid.appendChild(card);
    });
  }

  // Search Submission
  if (heroSearchForm) {
    heroSearchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      loadProperties({
        thana: thanaSelect.value,
        max_total_cost: maxCostSelect.value,
        category: categorySelect.value
      });
      // Scroll to listings section
      const listSec = document.getElementById('listings-section');
      if (listSec) listSec.scrollIntoView({ behavior: 'smooth' });
    });
  }

  function resetSearch() {
    if (heroSearchForm) heroSearchForm.reset();
    if (thanaSelect) thanaSelect.value = 'all';
    if (maxCostSelect) maxCostSelect.value = '';
    if (categorySelect) categorySelect.value = 'all';
    document.querySelectorAll('.locality-chip').forEach(c => c.classList.remove('active'));
    loadProperties({});
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', (e) => {
      e.preventDefault();
      resetSearch();
    });
  }

  // Quick Locality Chips
  document.querySelectorAll('.locality-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.locality-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const thana = chip.getAttribute('data-thana');
      if (thanaSelect) thanaSelect.value = thana;
      loadProperties({ thana });
      const listSec = document.getElementById('listings-section');
      if (listSec) listSec.scrollIntoView({ behavior: 'smooth' });
    });
  });

  // Initial Load
  loadProperties({});
});
