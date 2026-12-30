/**
 * NeerThikana - Single Property Details Script (XSS-safe)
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
  const esc = (v) => window.NeerSafe.escapeHtml(v);
  const safeUrl = (u) => window.NeerSafe.safeUrl(u);

  const urlParams = new URLSearchParams(window.location.search);
  const propertyId = urlParams.get('id') || '1';

  const loadingState = document.getElementById('loading-state');
  const detailsContent = document.getElementById('details-content');

  try {
    const res = await fetch(`/api/properties/${encodeURIComponent(propertyId)}`);
    const json = await res.json();

    if (!json.success || !json.data) {
      if (loadingState) {
        loadingState.innerHTML = '<div class="no-results"><h3>Property Not Found</h3><p>The requested listing could not be found or has been taken down.</p><a href="/" class="btn btn-primary">Return to Homepage</a></div>';
      }
      return;
    }

    const p = json.data;
    const costs = p.cost_breakdown;

    if (loadingState) loadingState.style.display = 'none';
    if (detailsContent) detailsContent.style.display = 'block';

    const imgEl = document.getElementById('detail-image');
    if (imgEl) {
      imgEl.src = safeUrl(p.cover_image, 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80');
      imgEl.alt = p.title || 'Property Photo';
    }

    const badgeContainer = document.getElementById('detail-badges');
    if (badgeContainer) {
      const rBadge = window.NeerUI
        ? window.NeerUI.renderRealityBadge(p.reality_score, p.review_count, false)
        : '';

      badgeContainer.innerHTML = `
        <span class="badge-status status-available">${esc(formatCategory(p.category))}</span>
        <span class="badge-status" style="background:var(--color-secondary-subtle); color:var(--color-primary); border:1px solid var(--color-secondary-border);">📍 ${esc(p.thana)}, ${esc(p.district || 'Dhaka')}</span>
        ${p.gas_type === 'titas_line'
          ? '<span class="badge-status" style="background:var(--color-success-bg); color:var(--color-success); border:1px solid var(--color-success-border);">Titas Line Gas</span>'
          : '<span class="badge-status" style="background:var(--color-accent-subtle); color:var(--color-accent-dark); border:1px solid var(--color-accent-border);">LPG Cylinder</span>'}
        ${rBadge}
      `;
    }

    const verBadgeEl = document.getElementById('detail-verification-badge');
    const verSummaryText = document.getElementById('verification-summary-text');
    const ver = p.verification || { status: 'pending', label: 'Verification pending', location_label: 'Approximate location' };
    if (verBadgeEl && window.NeerUI) {
      verBadgeEl.innerHTML = window.NeerUI.renderVerificationBadge(ver);
    }
    if (verSummaryText) {
      if (ver.status === 'verified') {
        verSummaryText.textContent = 'Identity, document, and property checks have been approved.';
      } else {
        verSummaryText.textContent = `Verification pending — identity (${ver.identity_verified ? 'approved' : 'not verified yet'}), documents (${ver.document_verified ? 'approved' : 'pending review'}), property check (${ver.property_verified ? 'approved' : 'pending review'}).`;
      }
    }

    const locPrecisionEl = document.getElementById('detail-location-precision');
    if (locPrecisionEl) {
      locPrecisionEl.textContent = ver.location_precision === 'exact'
        ? '📍 Exact location confirmed.'
        : '📍 Approximate location shown for sample listings. On real verified listings in production, exact flat address and holding number are shared only after an accepted visit or conversation.';
    }

    document.getElementById('detail-title').textContent = p.title || '';
    document.getElementById('detail-address').textContent = `📍 ${p.area_address || ''}`;
    document.getElementById('detail-beds').textContent = p.bedrooms;
    document.getElementById('detail-baths').textContent = p.bathrooms;
    document.getElementById('detail-balconies').textContent = p.balconies;
    document.getElementById('detail-sqft').textContent = p.size_sqft;
    document.getElementById('detail-floor').textContent = `${p.floor_number} of ${p.total_floors}`;
    document.getElementById('detail-description').textContent = p.description || '';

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

    document.getElementById('detail-total-cost').innerHTML = `${esc(formatBDT(costs.total_monthly_cost))}<span style="font-size:0.9rem;font-weight:600;color:var(--color-text-muted);">/month</span>`;
    document.getElementById('cost-base-rent').textContent = formatBDT(costs.base_rent);
    document.getElementById('cost-service-charge').textContent = formatBDT(costs.service_charge);
    document.getElementById('cost-gas').textContent = formatBDT(costs.est_gas_bill);
    document.getElementById('cost-water').textContent = formatBDT(costs.est_water_bill);
    document.getElementById('cost-electricity').textContent = formatBDT(costs.est_electricity_bill);
    document.getElementById('cost-grand-total').textContent = formatBDT(costs.total_monthly_cost);
    document.getElementById('cost-advance').textContent = `${formatBDT(costs.advance_amount)} (${costs.advance_deposit_months} months rent)`;

    // Landlord contact (strictly masked by default and in demo mode)
    document.getElementById('detail-landlord-name').textContent = p.landlord_name || 'Property Owner';
    const privacyNoteEl = document.getElementById('contact-privacy-note');
    const callBtn = document.getElementById('call-landlord-btn');
    if (callBtn) {
      if (p.landlord_phone) {
        const cleanTel = String(p.landlord_phone).replace(/[^\d+]/g, '');
        callBtn.href = `tel:${cleanTel}`;
        callBtn.textContent = `📞 Call Landlord (${p.landlord_phone})`;
        if (privacyNoteEl) privacyNoteEl.textContent = 'Visible because you are authorized for this listing.';
      } else {
        const reason = p.contact_access_reason || 'interaction_required';
        if (reason === 'demo_masked') {
          callBtn.href = '#';
          callBtn.classList.remove('btn-primary');
          callBtn.classList.add('btn-secondary');
          callBtn.style.pointerEvents = 'none';
          callBtn.textContent = `🔒 Masked (${p.landlord_phone_masked || 'hidden in demo'})`;
          if (privacyNoteEl) privacyNoteEl.textContent = 'Phone numbers stay masked in isolated Demo accounts. On real accounts in a production deployment, contact details unlock only after an accepted visit or conversation.';
        } else if (reason === 'login_required') {
          callBtn.href = '/login';
          callBtn.textContent = `🔒 Sign in to request contact (${p.landlord_phone_masked || 'hidden'})`;
          if (privacyNoteEl) privacyNoteEl.textContent = 'Sign in and message the landlord or book a visit to request contact details.';
        } else {
          callBtn.href = `/messages?property_id=${encodeURIComponent(p.id)}`;
          callBtn.classList.remove('btn-primary');
          callBtn.classList.add('btn-secondary');
          callBtn.textContent = `🔒 Phone masked (${p.landlord_phone_masked || 'hidden'})`;
          if (privacyNoteEl) privacyNoteEl.textContent = 'Full phone number is revealed only after an accepted visit or an existing conversation with the landlord.';
        }
      }
    }

    const isDemoViewer = p.contact_access_reason === 'demo_masked';
    const msgBtn = document.getElementById('message-landlord-btn');
    if (msgBtn) {
      msgBtn.href = `/messages?property_id=${encodeURIComponent(p.id)}`;
      if (isDemoViewer) {
        msgBtn.textContent = '💬 Message Landlord (Read-Only Demo)';
        msgBtn.title = 'Demo accounts can preview messaging in read-only mode';
      }
    }
    const visitBtn = document.getElementById('book-visit-btn');
    if (visitBtn) {
      visitBtn.href = `/appointments?book_property_id=${encodeURIComponent(p.id)}`;
      if (isDemoViewer) {
        visitBtn.textContent = '📅 Book Physical Visit (Read-Only Demo)';
        visitBtn.title = 'Demo accounts can preview visits in read-only mode';
      }
    }

    // Mini Map (escaped popup content)
    if (p.latitude && p.longitude && typeof L !== 'undefined') {
      try {
        const miniMap = L.map('property-mini-map', { zoomControl: true, scrollWheelZoom: false }).setView([Number(p.latitude), Number(p.longitude)], 15);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap'
        }).addTo(miniMap);

        const popupNode = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = p.title || 'Property';
        popupNode.appendChild(strong);
        popupNode.appendChild(document.createElement('br'));
        popupNode.appendChild(document.createTextNode(`Total Monthly Cost: ${formatBDT(costs.total_monthly_cost)}/mo`));

        L.marker([Number(p.latitude), Number(p.longitude)]).addTo(miniMap).bindPopup(popupNode).openPopup();

        const mapNoteEl = document.getElementById('map-precision-note');
        if (mapNoteEl) {
          if (p.exact_location_hidden === false) {
            mapNoteEl.textContent = `Exact location authorized. GPS: ${p.latitude}, ${p.longitude}`;
          } else {
            mapNoteEl.textContent = p.contact_access_reason === 'demo_masked'
              ? 'Approximate neighborhood pin shown for this sample demo listing. In a production deployment with real verified accounts, exact address and coordinates unlock only after an accepted visit or conversation.'
              : 'Approximate neighborhood pin shown on map. Exact flat address and coordinates are revealed only for real verified accounts after an accepted visit or conversation.';
          }
        }
        const fullMapBtn = document.getElementById('open-full-map-btn');
        if (fullMapBtn) fullMapBtn.href = `/map?id=${encodeURIComponent(p.id)}`;
      } catch {
        console.warn('Mini-map initialization notice');
      }
    }

    loadPropertyReviews(propertyId);
    setupReviewForm(propertyId);
  } catch {
    console.error('Error fetching property details');
  }
});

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
      tierEl.className = 'reality-badge reality-badge-none reality-badge-inline';
      tierEl.textContent = 'No Reality Score yet';
    }
    if (countEl) countEl.textContent = 'No reviews yet — be the first to rate';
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
  const tierLabel = score >= 4.0 ? 'Strong Condition Score' : (score >= 3.0 ? 'Mixed Condition Score' : 'Issues Reported');

  if (numEl) numEl.textContent = score.toFixed(1);
  if (tierEl) {
    tierEl.className = `reality-badge ${tierClass} reality-badge-inline`;
    tierEl.textContent = `🛡️ ${tierLabel}`;
  }
  if (countEl) {
    countEl.textContent = `Based on ${totalReviews} ${totalReviews === 1 ? 'review' : 'reviews'} (5-category avg)`;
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

async function loadPropertyReviews(propId) {
  const esc = (v) => window.NeerSafe.escapeHtml(v);
  try {
    const res = await fetch(`/api/reviews/property/${encodeURIComponent(propId)}`);
    const json = await res.json();
    if (!json.success || !json.data) return;

    const { average_rating, total_reviews, rating_breakdown, reality_score, reality_breakdown, reviews } = json.data;
    renderRealityCheckSection(reality_score, reality_breakdown, total_reviews);

    const titleRatingVal = document.getElementById('title-rating-val');
    const titleRatingCount = document.getElementById('title-rating-count');
    if (titleRatingVal && titleRatingCount) {
      titleRatingVal.textContent = (average_rating !== null && total_reviews > 0) ? `${Number(average_rating).toFixed(1)}/5` : 'No rating yet';
      titleRatingCount.textContent = total_reviews;
    }

    const avgScoreEl = document.getElementById('review-avg-score');
    const starsDisplayEl = document.getElementById('review-stars-display');
    const totalCountEl = document.getElementById('review-total-count');
    if (avgScoreEl) avgScoreEl.textContent = (average_rating !== null && total_reviews > 0) ? Number(average_rating).toFixed(1) : '—';
    if (totalCountEl) totalCountEl.textContent = `${total_reviews} ${total_reviews === 1 ? 'Review' : 'Reviews'}`;
    if (starsDisplayEl) {
      let stars = '';
      const filled = (average_rating !== null && total_reviews > 0) ? Math.round(average_rating) : 0;
      for (let i = 1; i <= 5; i++) stars += i <= filled ? '★' : '☆';
      starsDisplayEl.textContent = stars;
    }

    const barsContainer = document.getElementById('rating-bars');
    if (barsContainer) {
      barsContainer.textContent = '';
      for (let star = 5; star >= 1; star--) {
        const count = rating_breakdown[star] || 0;
        const pct = total_reviews > 0 ? Math.round((count / total_reviews) * 100) : 0;
        const row = document.createElement('div');
        row.className = 'rating-bar-row';
        row.innerHTML = `
          <span style="width: 45px; font-weight: 700;">${star} star</span>
          <div class="rating-bar-track"><div class="rating-bar-fill" style="width: ${pct}%;"></div></div>
          <span style="width: 30px; text-align: right; color: var(--color-text-muted); font-size: 0.75rem;">${esc(count)}</span>
        `;
        barsContainer.appendChild(row);
      }
    }

    const listContainer = document.getElementById('reviews-list-container');
    if (listContainer) {
      listContainer.textContent = '';
      if (reviews.length === 0) {
        listContainer.innerHTML = '<div style="padding: 24px; text-align: center; background: #f8fafc; border-radius: var(--radius-md); border: 1px dashed var(--color-border); color: var(--color-text-muted);"><p style="font-weight: 700; color: var(--color-text-main); margin-bottom: 4px;">No reviews yet for this home</p><p style="font-size: 0.85rem; margin: 0;">Be the first reviewer to share your experience!</p></div>';
        return;
      }

      reviews.forEach(r => {
        const dateStr = new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        let stars = '';
        for (let i = 1; i <= 5; i++) stars += i <= Number(r.rating) ? '★' : '☆';

        const card = document.createElement('div');
        card.className = 'review-item-card';
        const gVal = Number(r.gas_rating || r.rating);
        const wVal = Number(r.water_rating || r.rating);
        const eVal = Number(r.electricity_rating || r.rating);
        const sVal = Number(r.security_rating || r.rating);
        const lVal = Number(r.landlord_rating || r.rating);

        const roleBadge = r.is_sample
          ? '<span class="review-badge-sample">Sample / Demo Review</span>'
          : (r.verified_tenant
            ? '<span class="review-badge-verified">✓ Verified Tenant</span>'
            : '<span class="review-badge-community">Community Review</span>');

        card.innerHTML = `
          <div class="review-top">
            <div>
              <span class="reviewer-name">${esc(r.user_name)}</span>
              ${roleBadge}
            </div>
            <span class="review-date">${esc(dateStr)}</span>
          </div>
          <div class="review-stars">${stars} (${esc(r.rating)}/5 Overall Star Rating)</div>
          <div class="review-cat-chips">
            <span>🔥 Gas ${esc(gVal)}/5</span>
            <span>💧 Water ${esc(wVal)}/5</span>
            <span>⚡ Elec ${esc(eVal)}/5</span>
            <span>🔒 Security ${esc(sVal)}/5</span>
            <span>🤝 Landlord ${esc(lVal)}/5</span>
          </div>
          <div class="review-content"></div>
        `;
        // Insert untrusted review body strictly with textContent
        card.querySelector('.review-content').textContent = r.review_text || '';
        listContainer.appendChild(card);
      });
    }
  } catch {
    console.error('Error loading reviews');
  }
}

async function setupReviewForm(propId) {
  const form = document.getElementById('submit-review-form');
  const submitBtn = document.getElementById('btn-submit-review');
  const nameInput = document.getElementById('review-user-name');
  const session = await window.NeerAuth.getSession();
  const isDemo = Boolean(session.authenticated && session.user && session.user.is_demo);
  if (nameInput && session.user) {
    nameInput.value = session.user.full_name || 'Account';
  }
  if (isDemo && submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Demo account — read only';
    submitBtn.style.opacity = '0.68';
  }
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
      starBtns.forEach(b => b.classList.toggle('active', parseInt(b.getAttribute('data-val'), 10) <= val));
    });
  });

  document.querySelectorAll('.cat-stars').forEach(group => {
    const targetId = group.getAttribute('data-target');
    const hiddenInput = document.getElementById(targetId);
    const labelEl = group.parentElement.querySelector('.cat-val-badge');
    const stars = group.querySelectorAll('.cat-star');
    stars.forEach(st => {
      st.addEventListener('click', () => {
        const val = parseInt(st.getAttribute('data-val'), 10);
        if (hiddenInput) hiddenInput.value = val;
        if (labelEl) labelEl.textContent = `${val}/5`;
        stars.forEach(s => s.classList.toggle('active', parseInt(s.getAttribute('data-val'), 10) <= val));
      });
    });
  });

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isDemo) return;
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

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting Review...';

      try {
        const res = await fetch('/api/reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            property_id: propId,
            rating,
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
          alert(`Review published! Updated Reality Score: ${json.reality_score}/5.`);
          document.getElementById('review-text-input').value = '';
          loadPropertyReviews(propId);
        } else {
          alert('Error: ' + (json.message || 'Failed to submit review'));
        }
      } catch {
        alert('Error submitting review.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = '✍️ Submit Review';
      }
    });
  }
}
