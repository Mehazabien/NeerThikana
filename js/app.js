/**
 * NeerThikana - Main Application Script
 * 
 * Handles rendering listing cards, calculating total monthly costs,
 * and filtering listings based on user search inputs.
 */

document.addEventListener('DOMContentLoaded', () => {
  const listingsGrid = document.getElementById('listings-grid');
  const resultsCount = document.getElementById('results-count');
  const searchForm = document.getElementById('search-form');
  const locationSelect = document.getElementById('search-location');
  const rentSelect = document.getElementById('search-rent');
  const bedroomSelect = document.getElementById('search-bedrooms');
  const resetBtn = document.getElementById('reset-btn');

  // Helper: Format BDT currency
  function formatBDT(amount) {
    return '৳' + amount.toLocaleString('en-IN');
  }

  // Render listing cards into the grid
  function renderListings(items) {
    listingsGrid.innerHTML = '';

    if (items.length === 0) {
      listingsGrid.innerHTML = `
        <div class="no-results">
          <div class="no-results-icon">🔍</div>
          <h3>No matching homes found</h3>
          <p>Try adjusting your search criteria or reset filters to see all available listings.</p>
          <button id="inline-reset-btn" class="btn btn-secondary">Reset Search Filters</button>
        </div>
      `;
      const inlineReset = document.getElementById('inline-reset-btn');
      if (inlineReset) {
        inlineReset.addEventListener('click', resetFilters);
      }
      if (resultsCount) resultsCount.textContent = '0 properties found';
      return;
    }

    if (resultsCount) {
      resultsCount.textContent = `Showing ${items.length} ${items.length === 1 ? 'property' : 'properties'} in Dhaka`;
    }

    items.forEach(item => {
      const totalMonthlyCost = item.monthlyRent + item.estimatedUtilityCost;

      const card = document.createElement('article');
      card.className = 'listing-card';
      card.innerHTML = `
        <div class="card-image-wrap">
          <img src="${item.image}" alt="${item.title}" class="card-image" loading="lazy" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80';" />
          <span class="card-badge">${item.badge || item.area}</span>
          <span class="area-tag"><i class="icon-pin">📍</i> ${item.area}</span>
        </div>

        <div class="card-content">
          <h3 class="card-title" title="${item.title}">${item.title}</h3>
          <p class="card-address">${item.address}</p>

          <div class="card-features">
            <span class="feature-item" title="${item.bedrooms} Bedrooms">
              <strong>🛏️ ${item.bedrooms}</strong> Beds
            </span>
            <span class="feature-item" title="${item.bathrooms} Bathrooms">
              <strong>🚿 ${item.bathrooms}</strong> Baths
            </span>
            <span class="feature-item" title="${item.sizeSqft} Square Feet">
              <strong>📐 ${item.sizeSqft}</strong> sqft
            </span>
          </div>

          <div class="cost-breakdown">
            <div class="cost-row">
              <span class="cost-label">Monthly Rent:</span>
              <span class="cost-value rent-val">${formatBDT(item.monthlyRent)}</span>
            </div>
            <div class="cost-row">
              <span class="cost-label" title="Estimated gas, electricity, water & service charges">
                Est. Utilities: ℹ️
              </span>
              <span class="cost-value utility-val">+ ${formatBDT(item.estimatedUtilityCost)}</span>
            </div>
          </div>

          <div class="total-cost-box">
            <div class="total-label-wrap">
              <span class="total-title">Total Monthly Cost</span>
              <span class="total-subtitle">Rent + Estimated Utilities</span>
            </div>
            <div class="total-amount">${formatBDT(totalMonthlyCost)}<span class="per-mo">/mo</span></div>
          </div>

          <div class="card-action">
            <button class="btn btn-primary btn-block btn-details" data-id="${item.id}">View Details</button>
          </div>
        </div>
      `;

      listingsGrid.appendChild(card);
    });

    // Attach click feedback for details buttons
    document.querySelectorAll('.btn-details').forEach(button => {
      button.addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        const listing = sampleListings.find(l => l.id === id);
        if (listing) {
          alert(`🏡 ${listing.title}\n\n📍 Location: ${listing.address}\n💰 Rent: ${formatBDT(listing.monthlyRent)}\n💡 Est. Utilities: ${formatBDT(listing.estimatedUtilityCost)}\n✨ Real Monthly Cost: ${formatBDT(listing.monthlyRent + listing.estimatedUtilityCost)}\n\n(Full details page coming soon in next version!)`);
        }
      });
    });
  }

  // Filter listings based on search criteria
  function applyFilters() {
    const selectedArea = locationSelect.value.trim().toLowerCase();
    const selectedRent = rentSelect.value;
    const selectedBedrooms = bedroomSelect.value;

    const filtered = sampleListings.filter(item => {
      // 1. Area filter
      if (selectedArea && selectedArea !== 'all') {
        if (!item.area.toLowerCase().includes(selectedArea)) {
          return false;
        }
      }

      // 2. Rent range filter (based on monthly rent)
      if (selectedRent && selectedRent !== 'all') {
        const rent = item.monthlyRent;
        if (selectedRent === 'under-20k' && rent >= 20000) return false;
        if (selectedRent === '20k-35k' && (rent < 20000 || rent > 35000)) return false;
        if (selectedRent === 'above-35k' && rent <= 35000) return false;
      }

      // 3. Bedrooms filter
      if (selectedBedrooms && selectedBedrooms !== 'all') {
        const beds = parseInt(selectedBedrooms, 10);
        if (selectedBedrooms === '4+' && item.bedrooms < 4) return false;
        if (selectedBedrooms !== '4+' && item.bedrooms !== beds) return false;
      }

      return true;
    });

    renderListings(filtered);
  }

  function resetFilters() {
    if (searchForm) searchForm.reset();
    locationSelect.value = 'all';
    rentSelect.value = 'all';
    bedroomSelect.value = 'all';
    renderListings(sampleListings);
  }

  // Event Listeners
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      applyFilters();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', (e) => {
      e.preventDefault();
      resetFilters();
    });
  }

  // Interactive header links for demo feedback
  const navLinks = document.querySelectorAll('.nav-menu a, .cta-calc-btn');
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href === '#' || href === '#login' || href === '#calculator') {
        e.preventDefault();
        const action = link.textContent.trim();
        if (action === 'Login') {
          alert('🔐 Login module will be available in the next release.');
        } else if (action === 'Calculator') {
          alert('🧮 Smart Rent & Utility Calculator is being wired up for the next phase!');
        } else if (action === 'Listings') {
          const listSec = document.getElementById('featured-listings');
          if (listSec) listSec.scrollIntoView({ behavior: 'smooth' });
        }
      }
    });
  });

  // Mobile navigation hamburger toggle
  const mobileToggle = document.getElementById('mobile-toggle');
  const navMenu = document.querySelector('.nav-menu');
  if (mobileToggle && navMenu) {
    mobileToggle.addEventListener('click', () => {
      navMenu.classList.toggle('nav-open');
      const isExpanded = navMenu.classList.contains('nav-open');
      mobileToggle.setAttribute('aria-expanded', isExpanded);
    });
  }

  // Initial render with all sample listings
  renderListings(sampleListings);
});
