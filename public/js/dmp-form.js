/**
 * NeerThikana - DMP Police Verification Form JS (XSS-safe)
 */
document.addEventListener('DOMContentLoaded', async () => {
  const membersTbody = document.getElementById('members-tbody');
  const addMemberBtn = document.getElementById('add-member-btn');
  const prefillBtn = document.getElementById('prefill-btn');
  const form = document.getElementById('dmp-form');
  const feedback = document.getElementById('form-feedback');
  const submitBtn = document.getElementById('submit-btn');

  const session = await window.NeerAuth.getSession();
  const isDemo = Boolean(session.authenticated && session.user && session.user.is_demo);
  if (isDemo && submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Save Form — Demo Read-Only';
    submitBtn.style.opacity = '0.68';
    submitBtn.style.cursor = 'not-allowed';
    if (feedback) {
      feedback.style.display = 'block';
      feedback.style.background = '#fefce8';
      feedback.style.color = '#854d0e';
      feedback.style.border = '1px solid #fde047';
      const roleNote = session.user.role === 'tenant'
        ? 'Demo Tenant accounts preview this printable DMP tenant-information form in read-only mode (landlord plan limits do not apply to demo tenant browsing).'
        : 'Demo Landlord accounts preview this form in read-only mode; saving requires a persistent database.';
      feedback.textContent = roleNote;
    }
  }

  function makeCellInput(className, placeholder, value, type = 'text', required = false) {
    const td = document.createElement('td');
    const input = document.createElement('input');
    input.type = type;
    input.className = `form-control ${className}`;
    input.placeholder = placeholder;
    input.value = value || '';
    input.style.padding = '4px 8px';
    input.style.fontSize = '0.85rem';
    if (required) input.required = true;
    td.appendChild(input);
    return td;
  }

  function addMemberRow(data = {}) {
    const tr = document.createElement('tr');
    tr.className = 'member-row';
    tr.appendChild(makeCellInput('m-name', 'Member Name', data.name, 'text', true));
    tr.appendChild(makeCellInput('m-age', 'Age (e.g. 28)', data.age));
    tr.appendChild(makeCellInput('m-rel', 'e.g. Wife, Son', data.relation, 'text', true));
    tr.appendChild(makeCellInput('m-occ', 'Occupation', data.occupation));
    tr.appendChild(makeCellInput('m-phone', '017xxxxxxxx', data.phone, 'tel'));

    const actionTd = document.createElement('td');
    actionTd.style.textAlign = 'center';
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn btn-outline btn-remove-member';
    removeBtn.style.cssText = 'color: #dc2626; border-color: #fca5a5; padding: 3px 8px; font-size: 0.75rem;';
    removeBtn.title = 'Remove Member';
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => tr.remove());
    actionTd.appendChild(removeBtn);
    tr.appendChild(actionTd);

    membersTbody.appendChild(tr);
  }

  // Form starts completely blank — never auto-populate fake personal data!
  addMemberBtn.addEventListener('click', () => addMemberRow());

  // Clearly fictional sample data ONLY when user explicitly clicks Prefill Sample Data
  prefillBtn.addEventListener('click', () => {
    document.getElementById('tenant_name').value = 'Sample Tenant Name';
    document.getElementById('father_name').value = 'Sample Father Name';
    document.getElementById('mother_name').value = 'Sample Mother Name';
    document.getElementById('dob').value = '1995-01-01';
    document.getElementById('marital_status').value = 'Single';
    document.getElementById('religion').value = 'Others';
    document.getElementById('nid_number').value = '1000000000';
    document.getElementById('phone').value = '01700000000';
    document.getElementById('email').value = 'sample@example.com';
    document.getElementById('occupation').value = 'Sample Occupation';
    document.getElementById('workplace_address').value = 'Sample Workplace Address, Dhaka';

    document.getElementById('perm_village').value = 'Sample Village / Road';
    document.getElementById('perm_post').value = 'Sample Post Office';
    document.getElementById('perm_thana').value = 'Sample Thana';
    document.getElementById('perm_district').value = 'Dhaka';

    document.getElementById('rent_flat').value = 'Sample Flat';
    document.getElementById('rent_holding').value = 'Sample House';
    document.getElementById('rent_road').value = 'Sample Road';
    document.getElementById('rent_thana').value = 'Mirpur';
    document.getElementById('rent_district').value = 'Dhaka';
    document.getElementById('landlord_name').value = 'Sample Landlord';
    document.getElementById('landlord_phone').value = '01700000001';

    document.getElementById('emg_name').value = 'Sample Emergency Contact';
    document.getElementById('emg_relation').value = 'Relative';
    document.getElementById('emg_phone').value = '01700000002';
    document.getElementById('emg_address').value = 'Sample Address';

    document.getElementById('maid_name').value = '';
    document.getElementById('maid_nid').value = '';
    document.getElementById('maid_phone').value = '';
    document.getElementById('maid_address').value = '';

    document.getElementById('prev_landlord_name').value = '';
    document.getElementById('prev_landlord_phone').value = '';
    document.getElementById('prev_landlord_address').value = '';

    membersTbody.textContent = '';
    addMemberRow({ name: 'Sample Family Member', age: '25', relation: 'Spouse', occupation: 'Sample', phone: '01700000003' });

    feedback.style.display = 'block';
    feedback.style.background = '#dbeafe';
    feedback.style.color = '#1e40af';
    feedback.style.border = '1px solid #bfdbfe';
    feedback.textContent = 'Clearly fictional sample data filled. Do not submit real personal data in demo mode.';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const familyMembers = [];
    document.querySelectorAll('.member-row').forEach(row => {
      const name = row.querySelector('.m-name').value.trim();
      if (name) {
        familyMembers.push({
          name,
          age: row.querySelector('.m-age').value.trim(),
          relation: row.querySelector('.m-rel').value.trim(),
          occupation: row.querySelector('.m-occ').value.trim(),
          phone: row.querySelector('.m-phone').value.trim()
        });
      }
    });

    const payload = {
      tenant_name: document.getElementById('tenant_name').value.trim(),
      father_name: document.getElementById('father_name').value.trim(),
      mother_name: document.getElementById('mother_name').value.trim(),
      dob: document.getElementById('dob').value,
      marital_status: document.getElementById('marital_status').value,
      religion: document.getElementById('religion').value,
      nid_number: document.getElementById('nid_number').value.trim(),
      phone: document.getElementById('phone').value.trim(),
      email: document.getElementById('email').value.trim(),
      occupation: document.getElementById('occupation').value.trim(),
      workplace_address: document.getElementById('workplace_address').value.trim(),
      perm_village: document.getElementById('perm_village').value.trim(),
      perm_post: document.getElementById('perm_post').value.trim(),
      perm_thana: document.getElementById('perm_thana').value.trim(),
      perm_district: document.getElementById('perm_district').value.trim(),
      rent_flat: document.getElementById('rent_flat').value.trim(),
      rent_holding: document.getElementById('rent_holding').value.trim(),
      rent_road: document.getElementById('rent_road').value.trim(),
      rent_thana: document.getElementById('rent_thana').value.trim(),
      rent_district: document.getElementById('rent_district').value.trim(),
      landlord_name: document.getElementById('landlord_name').value.trim(),
      landlord_phone: document.getElementById('landlord_phone').value.trim(),
      emg_name: document.getElementById('emg_name').value.trim(),
      emg_relation: document.getElementById('emg_relation').value.trim(),
      emg_phone: document.getElementById('emg_phone').value.trim(),
      emg_address: document.getElementById('emg_address').value.trim(),
      maid_name: document.getElementById('maid_name').value.trim(),
      maid_nid: document.getElementById('maid_nid').value.trim(),
      maid_phone: document.getElementById('maid_phone').value.trim(),
      maid_address: document.getElementById('maid_address').value.trim(),
      prev_landlord_name: document.getElementById('prev_landlord_name').value.trim(),
      prev_landlord_phone: document.getElementById('prev_landlord_phone').value.trim(),
      prev_landlord_address: document.getElementById('prev_landlord_address').value.trim(),
      family_members: familyMembers
    };

    const submitBtn = document.getElementById('submit-btn');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Generating Form...';

    try {
      const res = await fetch('/api/dmp/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success && data.data) {
        feedback.style.display = 'block';
        feedback.style.background = '#d1fae5';
        feedback.style.color = '#065f46';
        feedback.style.border = '1px solid #a7f3d0';
        feedback.textContent = `Success! Form Reference: ${data.data.ref_code}. Redirecting to printable view...`;
        setTimeout(() => {
          window.location.href = `/dmp-view?id=${encodeURIComponent(data.data.id)}`;
        }, 800);
      } else {
        throw new Error(data.message || 'Submission failed');
      }
    } catch (err) {
      feedback.style.display = 'block';
      feedback.style.background = '#fee2e2';
      feedback.style.color = '#b91c1c';
      feedback.style.border = '1px solid #fca5a5';
      feedback.textContent = `Error: ${err.message}`;
      submitBtn.disabled = false;
      submitBtn.textContent = '📄 Save Printable DMP Form';
    }
  });
});
