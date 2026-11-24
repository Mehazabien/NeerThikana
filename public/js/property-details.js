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
      badgeContainer.innerHTML = `
        <span class="badge-status status-available">${formatCategory(p.category)}</span>
        <span class="badge-status" style="background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd;">📍 ${p.thana}, ${p.district || 'Dhaka'}</span>
        ${p.gas_type === 'titas_line' 
          ? '<span class="badge-status" style="background:#ecfdf5; color:#047857; border:1px solid #a7f3d0;">Titas Line Gas</span>' 
          : '<span class="badge-status" style="background:#fef3c7; color:#92400e; border:1px solid #fde68a;">LPG Cylinder</span>'}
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
    document.getElementById('detail-landlord-name').textContent = p.landlord_name || 'Dhaka Property Owner';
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

  } catch (err) {
    console.error('Error fetching property details:', err);
  }
});
