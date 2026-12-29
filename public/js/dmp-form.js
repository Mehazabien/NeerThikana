/**
 * NeerThikana - DMP Police Verification Form JS (XSS-safe)
 */
document.addEventListener('DOMContentLoaded', () => {
  const membersTbody = document.getElementById('members-tbody');
  const addMemberBtn = document.getElementById('add-member-btn');
  const prefillBtn = document.getElementById('prefill-btn');
  const form = document.getElementById('dmp-form');
  const feedback = document.getElementById('form-feedback');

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

  addMemberRow({ name: 'Nusrat Jahan', age: '28', relation: 'Wife', occupation: 'School Teacher', phone: '01715000000' });
  addMemberRow({ name: 'Rayyan Islam', age: '3', relation: 'Son', occupation: 'Child', phone: 'N/A' });

  addMemberBtn.addEventListener('click', () => addMemberRow());

  prefillBtn.addEventListener('click', () => {
    document.getElementById('tenant_name').value = 'Rahimul Islam';
    document.getElementById('father_name').value = 'Rafiqul Islam';
    document.getElementById('mother_name').value = 'Rokeya Begum';
    document.getElementById('dob').value = '1994-06-15';
    document.getElementById('marital_status').value = 'Married';
    document.getElementById('religion').value = 'Islam';
    document.getElementById('nid_number').value = '19942691234567890';
    document.getElementById('phone').value = '01671998877';
    document.getElementById('email').value = 'rahim@gmail.com';
    document.getElementById('occupation').value = 'Software Engineer (Data Systems Ltd.)';
    document.getElementById('workplace_address').value = 'Plot 7, Block B, Bashundhara R/A, Dhaka';

    document.getElementById('perm_village').value = 'Vill: Krishnapur, Master Para Road';
    document.getElementById('perm_post').value = 'Chowmuhani';
    document.getElementById('perm_thana').value = 'Begumganj';
    document.getElementById('perm_district').value = 'Noakhali';

    document.getElementById('rent_flat').value = 'Flat 4B, 4th Floor';
    document.getElementById('rent_holding').value = 'House 42, Road 7';
    document.getElementById('rent_road').value = 'Block C, Bashundhara R/A';
    document.getElementById('rent_thana').value = 'Bhatara';
    document.getElementById('rent_district').value = 'Dhaka';
    document.getElementById('landlord_name').value = 'Kabir Chowdhury';
    document.getElementById('landlord_phone').value = '01711223344';

    document.getElementById('emg_name').value = 'Shahidul Islam (Brother)';
    document.getElementById('emg_relation').value = 'Elder Brother';
    document.getElementById('emg_phone').value = '01712998877';
    document.getElementById('emg_address').value = 'Mirpur-10, Dhaka';

    document.getElementById('maid_name').value = 'Fatema Begum';
    document.getElementById('maid_nid').value = '19852691234560000';
    document.getElementById('maid_phone').value = '01811223344';
    document.getElementById('maid_address').value = 'Bhatara Bastee, Dhaka';

    document.getElementById('prev_landlord_name').value = 'Engr. Mofizur Rahman';
    document.getElementById('prev_landlord_phone').value = '01819223344';
    document.getElementById('prev_landlord_address').value = 'House 14, Road 3, Dhanmondi, Dhaka';

    feedback.style.display = 'block';
    feedback.style.background = '#dbeafe';
    feedback.style.color = '#1e40af';
    feedback.style.border = '1px solid #bfdbfe';
    feedback.textContent = 'Sample data prefilled successfully! Click "Generate Official CIMS PDF Form" below.';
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
      submitBtn.textContent = '👮 Generate Official CIMS PDF Form';
    }
  });
});
