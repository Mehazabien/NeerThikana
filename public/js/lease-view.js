/**
 * NeerThikana - Single Lease Legal Document Renderer
 * Populates official tenancy agreement document with database data
 */

function formatBDT(amount) {
  return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const leaseId = urlParams.get('id') || '1';

  try {
    const res = await fetch(`/api/leases/${leaseId}`);
    const json = await res.json();

    if (!json.success || !json.data) {
      alert('Lease document not found');
      window.location.href = '/leases';
      return;
    }

    const doc = json.data;

    // Header
    document.getElementById('doc-ref').textContent = doc.agreement_number || `NT-LEASE-2026-${doc.id}`;
    document.getElementById('doc-date').textContent = new Date(doc.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    // Parties
    document.getElementById('party-landlord-name').textContent = doc.landlord.name || 'Kabir Chowdhury';
    document.getElementById('party-landlord-phone').textContent = doc.landlord.phone || '01711223344';
    document.getElementById('party-landlord-nid').textContent = doc.landlord.nid || '19822691234567890';

    document.getElementById('party-tenant-name').textContent = doc.tenant.name || 'Rahimul Islam';
    document.getElementById('party-tenant-phone').textContent = doc.tenant.phone || '01671998877';
    document.getElementById('party-tenant-nid').textContent = doc.tenant.nid || '19912699876543210';

    // Property specs
    const p = doc.property || {};
    document.getElementById('prop-desc-title').textContent = p.title || 'Residential Flat';
    document.getElementById('prop-desc-address').textContent = `${p.area_address || ''}, ${p.thana || ''}, ${p.district || ''}`;
    document.getElementById('prop-desc-floor').textContent = `Floor ${p.floor_number || 3}`;
    document.getElementById('prop-desc-sqft').textContent = p.size_sqft || 1200;
    document.getElementById('prop-desc-rooms').textContent = `${p.bedrooms || 3} Bedrooms, ${p.bathrooms || 2} Bathrooms, ${p.balconies || 1} Balconies`;
    document.getElementById('prop-desc-gas').textContent = p.gas_type === 'titas_line' ? 'Government Titas Line Gas' : 'LPG Gas Cylinder';
    document.getElementById('prop-desc-water').textContent = p.water_supply === 'wasa_24_7' ? '24/7 WASA Line' : 'Deep Tubewell';
    document.getElementById('prop-desc-elec').textContent = p.electricity_type === 'prepaid' ? 'Prepaid Smart Card' : 'Postpaid Traditional';

    // Financials
    document.getElementById('fin-rent').textContent = formatBDT(doc.costs.base_rent);
    document.getElementById('fin-service').textContent = formatBDT(doc.costs.service_charge);
    document.getElementById('fin-advance').textContent = `${formatBDT(doc.costs.advance_amount)} (${doc.costs.advance_deposit_months || 2} months)`;
    document.getElementById('fin-due-day').textContent = doc.payment_due_day || 7;

    // Covenants & Terms
    const startStr = new Date(doc.start_date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const endStr = new Date(doc.end_date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

    let termsText = `1. DURATION: This tenancy agreement shall commence on ${startStr} and remain valid until ${endStr}.\n`;
    termsText += `2. NOTICE PERIOD: Either party may terminate this agreement prior to the expiration by serving at least ${doc.notice_period_days || 60} days written notice.\n`;
    termsText += `3. RENT PAYMENT: Rent is payable in advance by the ${doc.payment_due_day || 7}th day of each calendar month.\n`;
    termsText += `4. RESIDENTIAL PURPOSE: The property shall be occupied strictly for lawful residential purposes.\n`;
    if (doc.special_terms) {
      termsText += `5. SPECIAL COVENANTS:\n${doc.special_terms}\n`;
    }
    termsText += `6. REFUND OF ADVANCE: The advance security deposit of ${formatBDT(doc.costs.advance_amount)} shall be refunded in full upon handover of vacant possession, subject to adjustment of utility dues or damages.`;

    document.getElementById('covenants-body').textContent = termsText;

  } catch (err) {
    console.error('Error loading lease document:', err);
  }
});
