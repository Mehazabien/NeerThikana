/**
 * NeerThikana - Advanced Search by Total Monthly Cost Script
 * Slider max dynamically syncs to /api/properties/meta/stats so NO property
 * is silently hidden on initial load (fixes 106 vs 107 mismatch).
 */
function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

function renderRealityBadge(score, reviewCount, isOverlay = true) {
  if (window.NeerUI && typeof window.NeerUI.renderRealityBadge === 'function') {
    return window.NeerUI.renderRealityBadge(score, reviewCount, isOverlay);
  }
  const posClass = isOverlay ? 'reality-badge-overlay' : 'reality-badge-inline';
  const count = Number(reviewCount || 0);
  if (score === null || score === undefined || isNaN(Number(score)) || count <= 0) {
    return `<span class="reality-badge reality-badge-none ${posClass}">No Reality Score yet</span>`;
  }
  const num = Number(score);
  const tier = num >= 4.0 ? 'reality-green' : (num >= 3.0 ? 'reality-amber' : 'reality-red');
  return `<span class="reality-badge ${tier} ${posClass}">🛡️ Reality ${num.toFixed(1)}/5 · ${count} ${count === 1 ? 'review' : 'reviews'}</span>`;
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

document.addEventListener('DOMContentLoaded', async () => {
  const esc = (v) => window.NeerSafe.escapeHtml(v);
  const safeUrl = (u) => window.NeerSafe.safeUrl(u);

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

  let defaultMaxCost = slider ? Number(slider.max || 95000) : 95000;

  function updateSliderLabel() {
    if (!slider || !sliderDisplay) return;
    const val = Number(slider.value);
    const max = Number(slider.max);
    sliderDisplay.textContent = val >= max
      ? `Any budget (up to ${formatBDT(max)})`
      : `${formatBDT(val)} / mo`;
  }

  // Sync slider max with actual catalog maximum cost before first query
  try {
    const metaRes = await fetch('/api/properties/meta/stats', { cache: 'no-store' });
    const metaJson = await metaRes.json();
    if (metaJson.success && metaJson.data && slider) {
      defaultMaxCost = Number(metaJson.data.recommended_slider_max || 95000);
      slider.max = String(defaultMaxCost);
      slider.value = String(defaultMaxCost);
    }
  } catch {}

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('thana') && thanaSelect) thanaSelect.value = urlParams.get('thana');
  if (urlParams.get('category') && categorySelect) categorySelect.value = urlParams.get('category');
  if (urlParams.get('reality_min') && realitySelect) realitySelect.value = urlParams.get('reality_min');
  if (urlParams.get('sort') && sortSelect) sortSelect.value = urlParams.get('sort');
  if (urlParams.get('max_cost') && slider) {
    slider.value = urlParams.get('max_cost');
  }
  updateSliderLabel();

  if (slider) {
    slider.addEventListener('input', updateSliderLabel);
    slider.addEventListener('change', () => fetchAndRender());
  }

  async function fetchAndRender() {
    if (searchGrid) {
      searchGrid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 40px;"><p style="color: var(--color-primary); font-weight: 700;">Loading rental homes across Bangladesh...</p></div>';
    }

    const params = new URLSearchParams();
    if (thanaSelect && thanaSelect.value !== 'all') params.append('location', thanaSelect.value);
    if (categorySelect && categorySelect.value !== 'all') params.append('category', categorySelect.value);
    if (bedroomsSelect && bedroomsSelect.value !== 'all') params.append('bedrooms', bedroomsSelect.value);
    if (gasSelect && gasSelect.value !== 'all') params.append('gas_type', gasSelect.value);
    if (liftSelect && liftSelect.value !== 'all') params.append('has_lift', liftSelect.value);
    if (realitySelect && realitySelect.value !== 'all') params.append('reality_min', realitySelect.value);
    if (sortSelect) params.append('sort', sortSelect.value);
    // Only apply max_total_cost when user lowers slider below catalog ceiling
    if (slider && Number(slider.value) < Number(slider.max)) {
      params.append('max_total_cost', slider.value);
    }

    try {
      const res = await fetch(`/api/properties?${params.toString()}`);
      const json = await res.json();
      if (json.success) renderResults(json.data, json.total_available);
    } catch {
      console.error('Error fetching search results');
    }
  }

  function renderResults(items, totalAvailable) {
    if (!searchGrid) return;
    searchGrid.textContent = '';
    const denom = Number(totalAvailable || items.length);

    if (items.length === 0) {
      searchGrid.innerHTML = '<div class="no-results"><div class="no-results-icon">🔎</div><h3>No homes within this monthly budget</h3><p>Try sliding the Total Monthly Cost slider higher or selecting a different district.</p></div>';
      if (resultsCount) resultsCount.textContent = `Showing 0 of ${denom} homes`;
      return;
    }

    if (resultsCount) {
      resultsCount.textContent = `Showing ${items.length} of ${denom} ${denom === 1 ? 'home' : 'homes'}`;
    }

    items.forEach(item => {
      const baseRent = Number(item.base_rent || 0);
      const serviceCharge = Number(item.service_charge || 0);
      const gas = Number(item.est_gas_bill || 0);
      const water = Number(item.est_water_bill || 0);
      const electricity = Number(item.est_electricity_bill || 0);
      const totalCost = Number(item.total_monthly_cost || (baseRent + serviceCharge + gas + water + electricity));
      const totalUtilityEstimate = serviceCharge + gas + water + electricity;

      const isBachelor = String(item.category || '').includes('bachelor');
      const gasBadgeText = item.gas_type === 'titas_line' ? 'Titas Line Gas' : 'LPG Cylinder';
      const gasBadgeClass = item.gas_type === 'titas_line' ? 'tag-titas' : 'tag-lpg';
      const districtTag = item.district && item.district !== item.thana ? `${item.thana}, ${item.district}` : item.thana;

      const card = document.createElement('article');
      card.className = 'listing-card';
      card.innerHTML = `
        <div class="card-image-wrap">
          <img src="${esc(safeUrl(item.cover_image))}" alt="${esc(item.title)}" class="card-image" loading="lazy" data-fallback="${esc(window.NeerSafe.DEFAULT_PROP_IMG)}" />
          <span class="card-badge ${isBachelor ? 'badge-bachelor' : ''}">${esc(formatCategory(item.category))}</span>
          ${renderRealityBadge(item.reality_score, item.review_count, true)}
          <span class="area-tag">📍 ${esc(districtTag)}</span>
        </div>

        <div class="card-content">
          <h3 class="card-title" title="${esc(item.title)}">${esc(item.title)}</h3>
          <p class="card-address">${esc(item.area_address)} · ${esc((item.verification && item.verification.location_label) || 'Approximate location')}</p>

          <div class="total-cost-box">
            <span class="total-title">Est. Total Monthly Cost</span>
            <div class="total-amount">${esc(formatBDT(totalCost))}<span class="per-mo">/mo</span></div>
            <span class="total-subtitle">Rent + Gas + WASA + Elec</span>
          </div>

          <div class="card-features">
            <span class="feature-item"><strong>🛏️ ${esc(item.bedrooms)}</strong> Beds</span>
            <span class="feature-item"><strong>🚿 ${esc(item.bathrooms)}</strong> Baths</span>
            <span class="feature-item"><strong>📐 ${esc(item.size_sqft)}</strong> sqft</span>
            <span class="feature-item"><strong>🏢 ${esc(item.floor_number)}F</strong></span>
          </div>

          <div class="card-tags">
            <span class="spec-tag ${gasBadgeClass}">${esc(gasBadgeText)}</span>
            ${item.has_lift ? '<span class="spec-tag tag-lift">Lift</span>' : '<span class="spec-tag">Walk-up</span>'}
            ${item.bachelor_allowed ? '<span class="spec-tag" style="background:var(--color-secondary-subtle);color:var(--color-primary);border-color:var(--color-secondary-border);">Bachelor OK</span>' : ''}
            ${item.verification && item.verification.status === 'verified'
              ? '<span class="spec-tag tag-lift">✓ Verified Listing</span>'
              : '<span class="spec-tag">Verification pending</span>'}
          </div>

          <div class="cost-breakdown">
            <div class="cost-row">
              <span class="cost-label">Base Monthly Rent</span>
              <span class="cost-value">${esc(formatBDT(baseRent))}</span>
            </div>
            <div class="cost-row">
              <span class="cost-label">Estimated Utilities</span>
              <span class="cost-value utility-val">+ ${esc(formatBDT(totalUtilityEstimate))}</span>
            </div>
          </div>

          <div class="card-action">
            <a href="/property?id=${encodeURIComponent(item.id)}" class="btn btn-primary btn-block">View Details &amp; Cost Breakdown</a>
          </div>
        </div>
      `;

      searchGrid.appendChild(card);
    });

    window.NeerSafe.bindImageFallbacks(searchGrid);
  }

  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      fetchAndRender();
    });
  }

  [thanaSelect, categorySelect, bedroomsSelect, gasSelect, liftSelect, realitySelect, sortSelect].forEach(elem => {
    if (elem) elem.addEventListener('change', fetchAndRender);
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (searchForm) searchForm.reset();
      if (slider) {
        slider.max = String(defaultMaxCost);
        slider.value = String(defaultMaxCost);
        updateSliderLabel();
      }
      fetchAndRender();
    });
  }

  fetchAndRender();
});
