/**
 * NeerThikana - Interactive Map Script (XSS-safe popups & cards)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const esc = (v) => window.NeerSafe.escapeHtml(v);
  const safeUrl = (u) => window.NeerSafe.safeUrl(u);

  let allProperties = [];
  let mapMarkers = [];
  let currentMap = null;

  const districtCoords = {
    'all': { lat: 23.6850, lng: 90.3563, zoom: 7 },
    'Dhaka': { lat: 23.8103, lng: 90.4125, zoom: 12 },
    'Mirpur': { lat: 23.8067, lng: 90.3644, zoom: 14 },
    'Dhanmondi': { lat: 23.7465, lng: 90.3760, zoom: 14 },
    'Uttara': { lat: 23.8759, lng: 90.3795, zoom: 14 },
    'Bashundhara': { lat: 23.8191, lng: 90.4526, zoom: 14 },
    'Mohammadpur': { lat: 23.7662, lng: 90.3587, zoom: 14 },
    'Gulshan': { lat: 23.7925, lng: 90.4078, zoom: 14 },
    'Banani': { lat: 23.7937, lng: 90.4066, zoom: 14 },
    'Badda': { lat: 23.7806, lng: 90.4267, zoom: 14 },
    'Jatrabari': { lat: 23.7115, lng: 90.4344, zoom: 14 },
    'Lalbagh': { lat: 23.7196, lng: 90.3887, zoom: 14 },
    'Motijheel': { lat: 23.7330, lng: 90.4172, zoom: 14 },
    'Chattogram': { lat: 22.3569, lng: 91.7832, zoom: 12 },
    'Khulna': { lat: 22.8456, lng: 89.5403, zoom: 12 },
    'Rajshahi': { lat: 24.3636, lng: 88.6241, zoom: 12 },
    'Sylhet': { lat: 24.8949, lng: 91.8687, zoom: 12 },
    'Barishal': { lat: 22.7010, lng: 90.3535, zoom: 12 },
    'Rangpur': { lat: 25.7439, lng: 89.2752, zoom: 12 },
    'Mymensingh': { lat: 24.7471, lng: 90.4203, zoom: 12 },
    "Cox's Bazar": { lat: 21.4272, lng: 92.0058, zoom: 12 },
    'Cumilla': { lat: 23.4607, lng: 91.1809, zoom: 12 },
    'Gazipur': { lat: 23.9999, lng: 90.4203, zoom: 12 },
    'Narayanganj': { lat: 23.6238, lng: 90.5000, zoom: 12 }
  };

  const districtSelect = document.getElementById('map-district-select');
  const categorySelect = document.getElementById('map-category-select');
  const maxCostSelect = document.getElementById('map-max-cost');
  const listingsContainer = document.getElementById('map-listings-container');
  const counterEl = document.getElementById('map-counter');

  function formatBDT(amount) {
    return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
  }

  function renderRealityBadge(score, reviewCount) {
    if (window.NeerUI && typeof window.NeerUI.renderRealityBadge === 'function') {
      return window.NeerUI.renderRealityBadge(score, reviewCount, false);
    }
    const count = Number(reviewCount || 0);
    if (score === null || score === undefined || isNaN(Number(score)) || count <= 0) {
      return '<span class="reality-badge reality-badge-none reality-badge-inline">No Reality Score yet</span>';
    }
    const num = Number(score);
    const tier = num >= 4.0 ? 'reality-green' : (num >= 3.0 ? 'reality-amber' : 'reality-red');
    return `<span class="reality-badge ${tier} reality-badge-inline">🛡️ Reality ${num.toFixed(1)}/5 · ${count} ${count === 1 ? 'review' : 'reviews'}</span>`;
  }

  function initMap() {
    currentMap = L.map('leaflet-map').setView([23.6850, 90.3563], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors | NeerThikana'
    }).addTo(currentMap);
  }

  async function loadData() {
    try {
      const res = await fetch('/api/properties');
      const json = await res.json();
      if (!json.success || !json.data) {
        listingsContainer.innerHTML = '<p style="padding: 20px; text-align: center; color: var(--color-text-muted);">Failed to load rental homes.</p>';
        return;
      }

      allProperties = json.data;

      const urlParams = new URLSearchParams(window.location.search);
      const preselectedId = urlParams.get('id');
      const preselectedDistrict = urlParams.get('district');
      if (preselectedDistrict && districtSelect) {
        districtSelect.value = preselectedDistrict;
      }

      renderMapAndListings();
      if (preselectedId) focusPropertyOnMap(parseInt(preselectedId, 10));
    } catch {
      console.error('Error fetching map properties');
    }
  }

  function renderMapAndListings() {
    const selectedDist = districtSelect.value;
    const selectedCat = categorySelect.value;
    const selectedCost = maxCostSelect.value;

    const filtered = allProperties.filter(p => {
      if (selectedDist !== 'all') {
        const dLower = (p.district || '').toLowerCase();
        const tLower = (p.thana || '').toLowerCase();
        const sLower = selectedDist.toLowerCase();
        if (dLower !== sLower && !tLower.includes(sLower)) return false;
      }
      if (selectedCat !== 'all' && p.category !== selectedCat) return false;
      if (selectedCost !== 'all' && Number(p.total_monthly_cost) > parseFloat(selectedCost)) return false;
      return true;
    });

    counterEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'Home' : 'Homes'} Found`;

    mapMarkers.forEach(m => currentMap.removeLayer(m));
    mapMarkers = [];
    listingsContainer.textContent = '';

    if (filtered.length === 0) {
      listingsContainer.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: var(--color-text-muted);"><div style="font-size: 2rem; margin-bottom: 8px;">🔍</div><p style="font-weight: 700; color: var(--color-text-main);">No homes match these filters</p><p style="font-size: 0.85rem;">Try choosing All Bangladesh or widening your budget.</p></div>';
      return;
    }

    // Deterministic small visual jitter for pins sharing rounded approximate coords
    const coordCount = new Map();
    filtered.forEach(p => {
      if (!p.latitude || !p.longitude) return;
      const baseKey = `${Number(p.latitude).toFixed(2)},${Number(p.longitude).toFixed(2)}`;
      const idx = coordCount.get(baseKey) || 0;
      coordCount.set(baseKey, idx + 1);
      const angle = idx * 1.1;
      const radius = idx === 0 ? 0 : Math.min(0.012, 0.003 * Math.ceil(idx / 6));
      const drawLat = Number(p.latitude) + Math.sin(angle) * radius;
      const drawLng = Number(p.longitude) + Math.cos(angle) * radius;

      const pinIcon = L.divIcon({
        className: 'custom-pin-container',
        html: `<div class="custom-pin">🏠 ${esc(formatBDT(p.total_monthly_cost))}</div>`,
        iconSize: [85, 30],
        iconAnchor: [42, 15],
        popupAnchor: [0, -15]
      });

      const marker = L.marker([drawLat, drawLng], { icon: pinIcon }).addTo(currentMap);

      const popupEl = document.createElement('div');
      popupEl.innerHTML = `
        <img src="${esc(safeUrl(p.cover_image))}" alt="${esc(p.title)}" class="popup-img" data-fallback="${esc(window.NeerSafe.DEFAULT_PROP_IMG)}" />
        <div class="popup-body">
          <div style="margin-bottom:6px;">${renderRealityBadge(p.reality_score, p.review_count)}</div>
          <h3 class="popup-title">${esc(p.title)}</h3>
          <div class="popup-loc">📍 ${esc(p.thana)}, ${esc(p.district)} · Approximate location • ${esc(p.bedrooms)} Beds</div>
          <div class="popup-cost-box">
            <div>
              <div class="popup-cost-label">Total Monthly Cost</div>
              <div class="popup-cost-val">${esc(formatBDT(p.total_monthly_cost))}<span style="font-family:var(--font-family);font-size:0.75rem;font-weight:normal;color:var(--color-text-muted);">/mo</span></div>
            </div>
            <div style="font-size:0.74rem; color:var(--color-success); font-weight:700;">Rent + Utilities</div>
          </div>
          <div class="popup-actions">
            <a href="/property?id=${encodeURIComponent(p.id)}" class="btn btn-primary btn-sm" style="text-align:center;">View Home Details ➜</a>
          </div>
        </div>
      `;
      window.NeerSafe.bindImageFallbacks(popupEl);

      marker.bindPopup(popupEl);
      marker.propertyId = Number(p.id);
      mapMarkers.push(marker);

      const card = document.createElement('div');
      card.className = 'map-property-card';
      card.setAttribute('data-id', String(p.id));
      card.innerHTML = `
        <img src="${esc(safeUrl(p.cover_image))}" alt="${esc(p.title)}" class="map-prop-thumb" data-fallback="${esc(window.NeerSafe.DEFAULT_PROP_IMG)}" />
        <div class="map-prop-details">
          <div>
            <div class="map-prop-title">${esc(p.title)}</div>
            <div class="map-prop-loc">📍 ${esc(p.thana)}, ${esc(p.district)} · Approximate location</div>
            <div style="margin-bottom:6px;">${renderRealityBadge(p.reality_score, p.review_count)}</div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px;">
            <div class="map-prop-cost-box">${esc(formatBDT(p.total_monthly_cost))}/mo</div>
            <span style="font-size: 0.76rem; color: var(--color-primary); font-weight: 700;">View 📍</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => focusPropertyOnMap(Number(p.id)));
      listingsContainer.appendChild(card);
    });

    window.NeerSafe.bindImageFallbacks(listingsContainer);

    if (districtCoords[selectedDist]) {
      const target = districtCoords[selectedDist];
      currentMap.flyTo([target.lat, target.lng], target.zoom, { duration: 1 });
    } else if (selectedDist !== 'all' && filtered.length > 0 && filtered[0].latitude && filtered[0].longitude) {
      currentMap.flyTo([Number(filtered[0].latitude), Number(filtered[0].longitude)], 13, { duration: 1 });
    }
  }

  function focusPropertyOnMap(propId) {
    const marker = mapMarkers.find(m => m.propertyId === propId);
    const prop = allProperties.find(p => Number(p.id) === propId);
    if (marker && prop && prop.latitude && prop.longitude) {
      currentMap.flyTo([Number(prop.latitude), Number(prop.longitude)], 15, { duration: 1 });
      setTimeout(() => marker.openPopup(), 800);
      document.querySelectorAll('.map-property-card').forEach(c => {
        c.classList.remove('active');
        if (parseInt(c.getAttribute('data-id'), 10) === propId) {
          c.classList.add('active');
          c.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }
  }

  if (districtSelect) districtSelect.addEventListener('change', renderMapAndListings);
  if (categorySelect) categorySelect.addEventListener('change', renderMapAndListings);
  if (maxCostSelect) maxCostSelect.addEventListener('change', renderMapAndListings);

  initMap();
  loadData();
});
