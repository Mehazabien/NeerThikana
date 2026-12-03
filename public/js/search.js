/**
 * NeerThikana - Advanced Search by Total Monthly Cost Script
 * Implements Feature 2: Search by total monthly cost (including utilities)
 */

function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

function renderRealityBadge(score, isOverlay = true) {
  if (score === null || score === undefined || isNaN(Number(score))) return '';
  const num = Number(score);
  const tier = num >= 4.0 ? 'reality-green' : (num >= 3.0 ? 'reality-amber' : 'reality-red');
  const posClass = isOverlay ? 'reality-badge-overlay' : 'reality-badge-inline';
  return `<span class="reality-badge ${tier} ${posClass}" title="Verified Tenant Living-Condition Score: ${num.toFixed(1)}/5">🛡️ Reality ${num.toFixed(1)}/5</span>`;
}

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
  const searchGrid = document.getElementById('search-listings-grid');
  const resultsCount = document.getElementById('search-results-count');
  const searchForm = document.getElementById('advanced-search-form');
  const slider = document.getElementById('filter-max-cost');
  const sliderDisplay = document.getElementById('slider-cost-display');
  const thanaSelect = document.getElementById('filter-thana');
  const categorySelect = document.getElementById('filter-category');
  const bedroomsSelect = document.getElementById('filter-bedrooms');
  const gasSelect = document.getElementById('filter-gas');
  const liftSelect = document.getElementById('filter-lift');
  const realitySelect = document.getElementById('filter-reality');
  const sortSelect = document.getElementById('filter-sort');
  const resetBtn = document.getElementById('sidebar-reset-btn');

  // Parse existing URL parameters if navigated from home
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('thana') && thanaSelect) thanaSelect.value = urlParams.get('thana');
  if (urlParams.get('category') && categorySelect) categorySelect.value = urlParams.get('category');
  if (urlParams.get('reality_min') && realitySelect) realitySelect.value = urlParams.get('reality_min');
  if (urlParams.get('sort') && sortSelect) sortSelect.value = urlParams.get('sort');
  if (urlParams.get('max_cost') && slider) {
    slider.value = urlParams.get('max_cost');
    if (sliderDisplay) sliderDisplay.textContent = formatBDT(slider.value) + ' / mo';
  }

  // Update slider display in real-time
  if (slider && sliderDisplay) {
    slider.addEventListener('input', () => {
      sliderDisplay.textContent = formatBDT(slider.value) + ' / mo';
    });
    // Trigger on change for quick live filtering
    slider.addEventListener('change', () => {
      fetchAndRender();
    });
  }

  async function fetchAndRender() {
    if (searchGrid) {
      searchGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 40px;">
          <p style="color: var(--color-primary); font-weight: 700;">Filtering rental homes across Bangladesh...</p>
        </div>
      `;
    }

    const params = new URLSearchParams();
    if (thanaSelect && thanaSelect.value !== 'all') params.append('location', thanaSelect.value);
    if (categorySelect && categorySelect.value !== 'all') params.append('category', categorySelect.value);
    if (bedroomsSelect && bedroomsSelect.value !== 'all') params.append('bedrooms', bedroomsSelect.value);
    if (gasSelect && gasSelect.value !== 'all') params.append('gas_type', gasSelect.value);
    if (liftSelect && liftSelect.value !== 'all') params.append('has_lift', liftSelect.value);
    if (realitySelect && realitySelect.value !== 'all') params.append('reality_min', realitySelect.value);
    if (sortSelect) params.append('sort', sortSelect.value);

    // Feature 2: Max Total Cost Filter
    if (slider) {
      params.append('max_total_cost', slider.value);
    }

    try {
      const res = await fetch(`/api/properties?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        renderResults(json.data);
      }
    } catch (err) {
      console.error('Error fetching search results:', err);
    }
  }

  function renderResults(items) {
    if (!searchGrid) return;
    searchGrid.innerHTML = '';

    if (items.length === 0) {
      searchGrid.innerHTML = `
        <div class="no-results">
          <div class="no-results-icon">🔎</div>
          <h3>No homes within this monthly budget</h3>
          <p>Try sliding the Total Monthly Cost slider higher or selecting a different Thana.</p>
        </div>
      `;
      if (resultsCount) resultsCount.textContent = '0 properties found';
      return;
    }

    if (resultsCount) {
      resultsCount.textContent = `Showing ${items.length} ${items.length === 1 ? 'home' : 'homes'} across Bangladesh`;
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
              <span class="total-subtitle">Rent + Gas + WASA + Elec</span>
            </div>
            <div class="total-amount">${formatBDT(totalCost)}<span class="per-mo">/mo</span></div>
          </div>

          <div class="card-features">
            <span class="feature-item"><strong>🛏️ ${item.bedrooms}</strong> Beds</span>
            <span class="feature-item"><strong>🚿 ${item.bathrooms}</strong> Baths</span>
            <span class="feature-item"><strong>📐 ${item.size_sqft}</strong> sqft</span>
            <span class="feature-item"><strong>🏢 ${item.floor_number}F</strong></span>
          </div>

          <div class="card-tags">
            <span class="spec-tag ${gasBadgeClass}">${gasBadgeText}</span>
            ${item.has_lift ? '<span class="spec-tag tag-lift">Lift</span>' : '<span class="spec-tag">Walk-up</span>'}
            ${item.bachelor_allowed ? '<span class="spec-tag" style="background:var(--color-secondary-subtle);color:var(--color-primary);border-color:var(--color-secondary-border);">Bachelor OK</span>' : ''}
          </div>

          <div class="cost-breakdown">
            <div class="cost-row">
              <span class="cost-label">Base Monthly Rent</span>
              <span class="cost-value">${formatBDT(baseRent)}</span>
            </div>
            <div class="cost-row">
              <span class="cost-label">Estimated Utilities</span>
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

      searchGrid.appendChild(card);
    });
  }

  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      fetchAndRender();
    });
  }

  // Reactive selects
  [thanaSelect, categorySelect, bedroomsSelect, gasSelect, liftSelect, realitySelect, sortSelect].forEach(elem => {
    if (elem) elem.addEventListener('change', fetchAndRender);
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (searchForm) searchForm.reset();
      if (slider) {
        slider.value = 80000;
        if (sliderDisplay) sliderDisplay.textContent = '৳80,000 / mo';
      }
      fetchAndRender();
    });
  }

  // Initial fetch
  fetchAndRender();
});
