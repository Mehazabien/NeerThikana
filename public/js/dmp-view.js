/**
 * NeerThikana - DMP Official Printable Document Viewer JS
 */

document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const formId = urlParams.get('id') || '1';

  try {
    const res = await fetch(`/api/dmp/${formId}`);
    const result = await res.json();

    if (!result.success || !result.data) {
      throw new Error(result.message || 'Unable to load DMP verification record');
    }

    const d = result.data;

    // Header & Ref
    document.getElementById('top-ref-code').textContent = d.ref_code || 'DMP-CIMS-2026-0001';
    document.getElementById('doc-ref-badge').textContent = d.ref_code || 'DMP-CIMS-2026-0001';

    // 1. Tenant Particulars
    document.getElementById('view-name').textContent = d.tenant_name || '-';
    document.getElementById('view-father').textContent = d.father_name || '-';
    document.getElementById('view-mother').textContent = d.mother_name || '-';
    document.getElementById('view-dob').textContent = d.dob || '-';
    document.getElementById('view-marital').textContent = d.marital_status || '-';
    document.getElementById('view-religion').textContent = d.religion || '-';
    document.getElementById('view-nid').textContent = d.nid_number || '-';
    document.getElementById('view-phone').textContent = d.phone || '-';
    document.getElementById('view-occupation').textContent = d.occupation || '-';
    document.getElementById('view-workplace').textContent = d.workplace_address || '-';

    // 2. Permanent Address
    const perm = d.permanent_address || {};
    document.getElementById('view-perm-village').textContent = perm.village_road || '-';
    document.getElementById('view-perm-post').textContent = perm.post_office || '-';
    document.getElementById('view-perm-thana').textContent = perm.thana || '-';
    document.getElementById('view-perm-district').textContent = perm.district || '-';

    // 3. Rented Address
    const rent = d.rented_address || {};
    document.getElementById('view-rent-flat').textContent = rent.flat_floor || '-';
    document.getElementById('view-rent-holding').textContent = rent.holding_no || '-';
    document.getElementById('view-rent-road').textContent = rent.road_block || '-';
    document.getElementById('view-rent-thana').textContent = rent.thana || '-';
    document.getElementById('view-rent-district').textContent = rent.district || 'Dhaka';
    document.getElementById('view-landlord-name').textContent = rent.landlord_name || '-';
    document.getElementById('view-landlord-phone').textContent = rent.landlord_phone || '-';

    // 4. Family Members
    const tbody = document.getElementById('view-members-tbody');
    tbody.innerHTML = '';
    const members = d.family_members && d.family_members.length > 0 ? d.family_members : [
      { name: 'N/A (Single Occupant)', age: '-', relation: 'Self', occupation: '-', phone: '-' }
    ];

    members.forEach((m, idx) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td style="text-align: center;">${idx + 1}</td>
        <td><strong>${m.name || '-'}</strong></td>
        <td>${m.age || '-'}</td>
        <td>${m.relation || '-'}</td>
        <td>${m.occupation || '-'}</td>
        <td>${m.phone || '-'}</td>
      `;
      tbody.appendChild(row);
    });

    // 5. Staff & Emergency
    const maid = d.housemaid || {};
    document.getElementById('view-maid-name').textContent = maid.name || 'N/A';
    document.getElementById('view-maid-contact').textContent = `${maid.nid ? 'NID: ' + maid.nid : ''} ${maid.phone ? 'Mob: ' + maid.phone : ''}`.trim() || 'N/A';

    const emg = d.emergency_contact || {};
    document.getElementById('view-emg-name').textContent = emg.name || 'N/A';
    document.getElementById('view-emg-contact').textContent = `${emg.phone || ''} (${emg.relation || ''})`.trim() || 'N/A';

    const prev = d.previous_landlord || {};
    document.getElementById('view-prev-landlord').textContent = `${prev.name || 'N/A'} - ${prev.phone || ''} ${prev.address ? '(' + prev.address + ')' : ''}`.trim() || 'N/A';

  } catch (err) {
    console.error('Failed to load DMP form:', err);
    alert('Unable to load police form: ' + err.message);
  }
});
