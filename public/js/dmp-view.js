/**
 * NeerThikana - DMP Official Printable Document Viewer JS (XSS-safe)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const formId = urlParams.get('id');

  if (!formId) {
    alert('No DMP verification record ID specified.');
    window.location.href = '/dmp-form';
    return;
  }

  try {
    const res = await fetch(`/api/dmp/${encodeURIComponent(formId)}`);
    const result = await res.json();

    if (!res.ok || !result.success || !result.data) {
      throw new Error(result.message || 'Unable to load DMP verification record');
    }

    const d = result.data;
    document.getElementById('top-ref-code').textContent = d.ref_code || '-';
    document.getElementById('doc-ref-badge').textContent = d.ref_code || '-';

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

    const perm = d.permanent_address || {};
    document.getElementById('view-perm-village').textContent = perm.village_road || '-';
    document.getElementById('view-perm-post').textContent = perm.post_office || '-';
    document.getElementById('view-perm-thana').textContent = perm.thana || '-';
    document.getElementById('view-perm-district').textContent = perm.district || '-';

    const rent = d.rented_address || {};
    document.getElementById('view-rent-flat').textContent = rent.flat_floor || '-';
    document.getElementById('view-rent-holding').textContent = rent.holding_no || '-';
    document.getElementById('view-rent-road').textContent = rent.road_block || '-';
    document.getElementById('view-rent-thana').textContent = rent.thana || '-';
    document.getElementById('view-rent-district').textContent = rent.district || 'Dhaka';
    document.getElementById('view-landlord-name').textContent = rent.landlord_name || '-';
    document.getElementById('view-landlord-phone').textContent = rent.landlord_phone || '-';

    const tbody = document.getElementById('view-members-tbody');
    tbody.textContent = '';
    const members = Array.isArray(d.family_members) && d.family_members.length > 0
      ? d.family_members
      : [{ name: 'N/A (Single Occupant)', age: '-', relation: 'Self', occupation: '-', phone: '-' }];

    members.forEach((m, idx) => {
      const row = document.createElement('tr');
      const idxTd = document.createElement('td');
      idxTd.style.textAlign = 'center';
      idxTd.textContent = String(idx + 1);

      const nameTd = document.createElement('td');
      const strong = document.createElement('strong');
      strong.textContent = m.name || '-';
      nameTd.appendChild(strong);

      const ageTd = document.createElement('td');
      ageTd.textContent = m.age || '-';
      const relTd = document.createElement('td');
      relTd.textContent = m.relation || '-';
      const occTd = document.createElement('td');
      occTd.textContent = m.occupation || '-';
      const phoneTd = document.createElement('td');
      phoneTd.textContent = m.phone || '-';

      row.append(idxTd, nameTd, ageTd, relTd, occTd, phoneTd);
      tbody.appendChild(row);
    });

    const maid = d.housemaid || {};
    document.getElementById('view-maid-name').textContent = maid.name || 'N/A';
    document.getElementById('view-maid-contact').textContent = `${maid.nid ? 'NID: ' + maid.nid : ''} ${maid.phone ? 'Mob: ' + maid.phone : ''}`.trim() || 'N/A';

    const emg = d.emergency_contact || {};
    document.getElementById('view-emg-name').textContent = emg.name || 'N/A';
    document.getElementById('view-emg-contact').textContent = `${emg.phone || ''} (${emg.relation || ''})`.trim() || 'N/A';

    const prev = d.previous_landlord || {};
    document.getElementById('view-prev-landlord').textContent = `${prev.name || 'N/A'} - ${prev.phone || ''} ${prev.address ? '(' + prev.address + ')' : ''}`.trim() || 'N/A';
  } catch (err) {
    alert('Unable to load police form: ' + err.message);
  }
});
