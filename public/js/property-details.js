/**
 * NeerThikana - Single Property Details Script
 * Displays comprehensive itemized cost sheet and Dhaka living scorecard
 */

function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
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
  const urlParams = new URLSearchParams(window.location.search);
  const propertyId = urlParams.get('id') || '1';

  const loadingState = document.getElementById('loading-state');
  const detailsContent = document.getElementById('details-content');

  try {
    const res = await fetch(`/api/properties/${propertyId}`);
    const json = await res.json();

    if (!json.success || !json.data) {
      if (loadingState) {
        loadingState.innerHTML = `
          <div class="no-results">
            <h3>Property Not Found</h3>
            <p>The requested listing could not be found or has been taken down.</p>
            <a href="/" class="btn btn-primary">Return to Homepage</a>
          </div>
        `;
      }
      return;
    }

    const p = json.data;
    const costs = p.cost_breakdown;

    // Hide loader, show details
    if (loadingState) loadingState.style.display = 'none';
    if (detailsContent) detailsContent.style.display = 'block';

    // Populate Cover Image
    const imgEl = document.getElementById('detail-image');
    if (imgEl) {
      imgEl.src = p.cover_image || 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80';
      imgEl.alt = p.title;
    }

    // Populate Badges
    const badgeContainer = document.getElementById('detail-badges');
    if (badgeContainer) {
      const rBadge = p.reality_score !== null && p.reality_score !== undefined
        ? (() => {
            const s = Number(p.reality_score);
            const tier = s >= 4.0 ? 'reality-green' : (s >= 3.0 ? 'reality-amber' : 'reality-red');
            return `<span class="reality-badge ${tier} reality-badge-inline">🛡️ Reality ${s.toFixed(1)}/5</span>`;
          })()
        : '';

      badgeContainer.innerHTML = `
        <span class="badge-status status-available">${formatCategory(p.category)}</span>
        <span class="badge-status" style="background:var(--color-secondary-subtle); color:var(--color-primary); border:1px solid var(--color-secondary-border);">📍 ${p.thana}, ${p.district || 'Dhaka'}</span>
        ${p.gas_type === 'titas_line' 
          ? '<span class="badge-status" style="background:var(--color-success-bg); color:var(--color-success); border:1px solid var(--color-success-border);">Titas Line Gas</span>' 
          : '<span class="badge-status" style="background:var(--color-accent-subtle); color:var(--color-accent-dark); border:1px solid var(--color-accent-border);">LPG Cylinder</span>'}
        ${rBadge}
      `;
    }

    // Title & Address
    document.getElementById('detail-title').textContent = p.title;
    document.getElementById('detail-address').textContent = `📍 ${p.area_address}`;

    // Specs
    document.getElementById('detail-beds').textContent = p.bedrooms;
    document.getElementById('detail-baths').textContent = p.bathrooms;
    document.getElementById('detail-balconies').textContent = p.balconies;
    document.getElementById('detail-sqft').textContent = p.size_sqft;
    document.getElementById('detail-floor').textContent = `${p.floor_number} of ${p.total_floors}`;

    // Description
    document.getElementById('detail-description').textContent = p.description;

    // Dhaka Scorecard
    document.getElementById('scorecard-gas').textContent = p.gas_type === 'titas_line' ? 'Government Titas Line Gas' : 'LPG Gas Cylinder';
    
    let waterText = 'WASA 24/7 Supply';
    if (p.water_supply === 'wasa_scheduled') waterText = 'WASA Scheduled Pumping';
    if (p.water_supply === 'deep_tubewell') waterText = 'Building Deep Tubewell';
    document.getElementById('scorecard-water').textContent = waterText;

    document.getElementById('scorecard-elec').textContent = p.electricity_type === 'prepaid' ? 'Prepaid Card Meter (DESCO/DPDC)' : 'Postpaid Traditional Meter';
    
    let genText = 'Partial (Lights & Fans)';
    if (p.generator_backup === 'full') genText = 'Full Flat (AC + Fridge)';
    if (p.generator_backup === 'none') genText = 'Lift Only / None';
    document.getElementById('scorecard-gen').textContent = genText;

    document.getElementById('scorecard-lift').textContent = p.has_lift ? 'Yes (Elevator in building)' : 'No (Walk-up staircase)';
    document.getElementById('scorecard-bachelor').textContent = p.bachelor_allowed ? 'Allowed (Bachelor Friendly)' : 'Family Only';

    // Feature 2: Itemized Cost Sheet
    document.getElementById('detail-total-cost').innerHTML = `${formatBDT(costs.total_monthly_cost)}<span style="font-size:0.9rem;font-weight:600;color:var(--color-text-muted);">/month</span>`;
    document.getElementById('cost-base-rent').textContent = formatBDT(costs.base_rent);
    document.getElementById('cost-service-charge').textContent = formatBDT(costs.service_charge);
    document.getElementById('cost-gas').textContent = formatBDT(costs.est_gas_bill);
    document.getElementById('cost-water').textContent = formatBDT(costs.est_water_bill);
    document.getElementById('cost-electricity').textContent = formatBDT(costs.est_electricity_bill);
    document.getElementById('cost-grand-total').textContent = formatBDT(costs.total_monthly_cost);

    document.getElementById('cost-advance').textContent = `${formatBDT(costs.advance_amount)} (${costs.advance_deposit_months} months rent)`;

    // Landlord Contact
    document.getElementById('detail-landlord-name').textContent = p.landlord_name || 'Property Owner';
    const callBtn = document.getElementById('call-landlord-btn');
    if (callBtn) {
      callBtn.href = `tel:${p.landlord_phone || '01711223344'}`;
      callBtn.innerHTML = `<span>📞</span> Call Landlord (${p.landlord_phone || '01711223344'})`;
    }

    const msgBtn = document.getElementById('message-landlord-btn');
    if (msgBtn) {
      msgBtn.href = `/messages?property_id=${p.id}`;
    }

    const visitBtn = document.getElementById('book-visit-btn');
    if (visitBtn) {
      visitBtn.href = `/appointments?book_property_id=${p.id}`;
    }

    // Mini Map
    if (p.latitude && p.longitude && typeof L !== 'undefined') {
      try {
        const miniMap = L.map('property-mini-map', { zoomControl: true, scrollWheelZoom: false }).setView([p.latitude, p.longitude], 15);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap'
        }).addTo(miniMap);

        L.marker([p.latitude, p.longitude]).addTo(miniMap)
          .bindPopup(`<strong>${p.title}</strong><br>Total Monthly Cost: ${formatBDT(costs.total_monthly_cost)}/mo`)
          .openPopup();

        document.getElementById('prop-coords-text').textContent = `${p.latitude}, ${p.longitude}`;
        const fullMapBtn = document.getElementById('open-full-map-btn');
        if (fullMapBtn) {
          fullMapBtn.href = `/map?id=${p.id}`;
        }
      } catch (mapErr) {
        console.warn('Mini-map initialization notice:', mapErr);
      }
    }

    // Load Reviews
    loadPropertyReviews(propertyId);
    setupReviewForm(propertyId);

  } catch (err) {
    console.error('Error fetching property details:', err);
  }
});

// Render the "Reality Check — What living here is really like" section
function renderRealityCheckSection(realityScore, breakdown, totalReviews) {
  const numEl = document.getElementById('reality-overall-num');
  const tierEl = document.getElementById('reality-tier-pill');
  const countEl = document.getElementById('reality-review-count-label');
  const barsList = document.getElementById('reality-bars-list');

  const categories = [
    { key: 'gas', label: '🔥 Gas Supply', desc: 'Stove pressure & consistency' },
    { key: 'water', label: '💧 Water Supply', desc: 'WASA clarity & availability' },
    { key: 'electricity', label: '⚡ Electricity', desc: 'Load-shedding & backup' },
    { key: 'security', label: '🔒 Security', desc: 'Gate watch, lighting & safety' },
    { key: 'landlord', label: '🤝 Landlord Behavior', desc: 'Cooperation & bill honesty' }
  ];

  if (realityScore === null || realityScore === undefined || !breakdown || totalReviews === 0) {
    if (numEl) numEl.textContent = '—';
    if (tierEl) {
      tierEl.className = 'reality-badge reality-amber reality-badge-inline';
      tierEl.textContent = 'Not Rated Yet';
    }
    if (countEl) countEl.textContent = 'Be the first tenant to rate real conditions';
    if (barsList) {
      barsList.innerHTML = categories.map(cat => `
        <div class="reality-bar-item">
          <div class="reality-bar-meta">
            <span class="reality-bar-name">${cat.label}</span>
            <span class="reality-bar-val">No data</span>
          </div>
          <div class="reality-bar-track"><div class="reality-bar-fill" style="width: 0%;"></div></div>
        </div>
      `).join('');
    }
    return;
  }

  const score = Number(realityScore);
  const tierClass = score >= 4.0 ? 'reality-green' : (score >= 3.0 ? 'reality-amber' : 'reality-red');
  const tierLabel = score >= 4.0 ? 'Verified Great Living' : (score >= 3.0 ? 'Mixed Living Reality' : 'Real Issues Reported');

  if (numEl) numEl.textContent = score.toFixed(1);
  if (tierEl) {
    tierEl.className = `reality-badge ${tierClass} reality-badge-inline`;
    tierEl.textContent = `🛡️ ${tierLabel}`;
  }
  if (countEl) {
    countEl.textContent = `Based on ${totalReviews} verified tenant ${totalReviews === 1 ? 'review' : 'reviews'}`;
  }

  if (barsList) {
    barsList.innerHTML = categories.map(cat => {
      const val = Number(breakdown[cat.key] || 0);
      const pct = Math.min(100, Math.round((val / 5) * 100));
      const barTier = val >= 4.0 ? 'fill-green' : (val >= 3.0 ? 'fill-amber' : 'fill-red');
      return `
        <div class="reality-bar-item">
          <div class="reality-bar-meta">
            <span class="reality-bar-name">${cat.label} <small>${cat.desc}</small></span>
            <span class="reality-bar-val">${val.toFixed(1)} / 5</span>
          </div>
          <div class="reality-bar-track">
            <div class="reality-bar-fill ${barTier}" style="width: ${pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }
}

// Load and render reviews for this property
async function loadPropertyReviews(propId) {
  try {
    const res = await fetch(`/api/reviews/property/${propId}`);
    const json = await res.json();

    if (!json.success || !json.data) return;

    const {
      average_rating,
      total_reviews,
      rating_breakdown,
      reality_score,
      reality_breakdown,
      reviews
    } = json.data;

    // Update Reality Check Section
    renderRealityCheckSection(reality_score, reality_breakdown, total_reviews);

    // Title rating pill
    const titleRatingVal = document.getElementById('title-rating-val');
    const titleRatingCount = document.getElementById('title-rating-count');
    if (titleRatingVal && titleRatingCount) {
      titleRatingVal.textContent = average_rating > 0 ? average_rating : 'New';
      titleRatingCount.textContent = total_reviews;
    }

    // Summary Score Box
    const avgScoreEl = document.getElementById('review-avg-score');
    const starsDisplayEl = document.getElementById('review-stars-display');
    const totalCountEl = document.getElementById('review-total-count');

    if (avgScoreEl) avgScoreEl.textContent = average_rating > 0 ? average_rating : '0.0';
    if (totalCountEl) totalCountEl.textContent = `${total_reviews} ${total_reviews === 1 ? 'Review' : 'Reviews'}`;

    if (starsDisplayEl) {
      let stars = '';
      for (let i = 1; i <= 5; i++) {
        stars += i <= Math.round(average_rating) ? '★' : '☆';
      }
      starsDisplayEl.textContent = stars;
    }

    // Rating Breakdown Bars
    const barsContainer = document.getElementById('rating-bars');
    if (barsContainer) {
      barsContainer.innerHTML = '';
      for (let star = 5; star >= 1; star--) {
        const count = rating_breakdown[star] || 0;
        const pct = total_reviews > 0 ? Math.round((count / total_reviews) * 100) : 0;
        const row = document.createElement('div');
        row.className = 'rating-bar-row';
        row.innerHTML = `
          <span style="width: 45px; font-weight: 700;">${star} star</span>
          <div class="rating-bar-track">
            <div class="rating-bar-fill" style="width: ${pct}%;"></div>
          </div>
          <span style="width: 30px; text-align: right; color: var(--color-text-muted); font-size: 0.75rem;">${count}</span>
        `;
        barsContainer.appendChild(row);
      }
    }

    // Reviews List
    const listContainer = document.getElementById('reviews-list-container');
    if (listContainer) {
      listContainer.innerHTML = '';

      if (reviews.length === 0) {
        listContainer.innerHTML = `
          <div style="padding: 24px; text-align: center; background: #f8fafc; border-radius: var(--radius-md); border: 1px dashed var(--color-border); color: var(--color-text-muted);">
            <p style="font-weight: 700; color: var(--color-text-main); margin-bottom: 4px;">No reviews yet for this home</p>
            <p style="font-size: 0.85rem; margin: 0;">Be the first verified tenant to share your experience!</p>
          </div>
        `;
        return;
      }

      reviews.forEach(r => {
        const dateStr = new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        let stars = '';
        for (let i = 1; i <= 5; i++) {
          stars += i <= r.rating ? '★' : '☆';
        }

        const card = document.createElement('div');
        card.className = 'review-item-card';
        const gVal = r.gas_rating || r.rating;
        const wVal = r.water_rating || r.rating;
        const eVal = r.electricity_rating || r.rating;
        const sVal = r.security_rating || r.rating;
        const lVal = r.landlord_rating || r.rating;

        card.innerHTML = `
          <div class="review-top">
            <div>
              <span class="reviewer-name">${r.user_name}</span>
              <span class="review-badge-verified">✓ Verified Tenant</span>
            </div>
            <span class="review-date">${dateStr}</span>
          </div>
          <div class="review-stars">${stars} (${r.rating}/5 Overall)</div>
          <div class="review-cat-chips">
            <span>🔥 Gas ${gVal}/5</span>
            <span>💧 Water ${wVal}/5</span>
            <span>⚡ Elec ${eVal}/5</span>
            <span>🔒 Security ${sVal}/5</span>
            <span>🤝 Landlord ${lVal}/5</span>
          </div>
          <div class="review-content">${r.review_text}</div>
        `;
        listContainer.appendChild(card);
      });
    }

  } catch (err) {
    console.error('Error loading reviews:', err);
  }
}

// Setup Interactive Review Form
function setupReviewForm(propId) {
  const form = document.getElementById('submit-review-form');
  const starBtns = document.querySelectorAll('.star-btn');
  const ratingInput = document.getElementById('selected-rating-val');
  const hintEl = document.getElementById('rating-label-hint');

  const ratingHints = {
    1: '1 - Poor living conditions',
    2: '2 - Below average',
    3: '3 - Average living experience',
    4: '4 - Good & well-maintained',
    5: '5 - Excellent & highly recommended'
  };

  starBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.getAttribute('data-val'), 10);
      ratingInput.value = val;
      if (hintEl) hintEl.textContent = ratingHints[val] || `${val} Stars`;

      starBtns.forEach(b => {
        const bVal = parseInt(b.getAttribute('data-val'), 10);
        if (bVal <= val) {
          b.classList.add('active');
        } else {
          b.classList.remove('active');
        }
      });
    });
  });

  // Interactive 5 category star selectors
  const catStarGroups = document.querySelectorAll('.cat-stars');
  catStarGroups.forEach(group => {
    const targetId = group.getAttribute('data-target');
    const hiddenInput = document.getElementById(targetId);
    const labelEl = group.parentElement.querySelector('.cat-val-badge');
    const stars = group.querySelectorAll('.cat-star');

    stars.forEach(st => {
      st.addEventListener('click', () => {
        const val = parseInt(st.getAttribute('data-val'), 10);
        if (hiddenInput) hiddenInput.value = val;
        if (labelEl) labelEl.textContent = `${val}/5`;
        stars.forEach(s => {
          const sVal = parseInt(s.getAttribute('data-val'), 10);
          s.classList.toggle('active', sVal <= val);
        });
      });
    });
  });

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const userName = document.getElementById('review-user-name').value.trim();
      const rating = parseInt(ratingInput.value, 10);
      const text = document.getElementById('review-text-input').value.trim();

      const gasRating = parseInt(document.getElementById('cat-gas-val')?.value || rating, 10);
      const waterRating = parseInt(document.getElementById('cat-water-val')?.value || rating, 10);
      const elecRating = parseInt(document.getElementById('cat-electricity-val')?.value || rating, 10);
      const secRating = parseInt(document.getElementById('cat-security-val')?.value || rating, 10);
      const landlordRating = parseInt(document.getElementById('cat-landlord-val')?.value || rating, 10);

      if (!text) {
        alert('Please write your review feedback.');
        return;
      }

      const submitBtn = document.getElementById('btn-submit-review');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting Review...';

      try {
        const res = await fetch('/api/reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            property_id: propId,
            user_name: userName,
            rating: rating,
            gas_rating: gasRating,
            water_rating: waterRating,
            electricity_rating: elecRating,
            security_rating: secRating,
            landlord_rating: landlordRating,
            review_text: text
          })
        });

        const json = await res.json();
        if (json.success) {
          alert(`✅ Review Published!\n\nUpdated Reality Score: ${json.reality_score}/5. Thank you for helping renters across Bangladesh.`);
          document.getElementById('review-text-input').value = '';
          // Reload reviews and Reality Check section immediately
          loadPropertyReviews(propId);
        } else {
          alert('Error: ' + (json.message || 'Failed to submit review'));
        }
      } catch (err) {
        console.error('Error submitting review:', err);
        alert('Error submitting review.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `<span>✍️</span> Submit Verified Review`;
      }
    });
  }
}

