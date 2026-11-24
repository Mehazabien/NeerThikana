/**
 * NeerThikana - Rent & Utility Split Calculator Script
 * Implements Feature 6: Flatshare / Bachelor Mess Expense Splitter
 */

document.addEventListener('DOMContentLoaded', () => {
  // Preset definitions
  const presets = {
    '3bed': {
      title: 'Bashundhara R/A Bachelor Mess',
      month: 'November 2026',
      baseRent: 24000,
      bills: {
        gas: 1400,
        water: 1200,
        elec: 2200,
        wifi: 1500,
        maid: 3500,
        waste: 600
      },
      roommates: [
        { name: 'Rahimul Islam (Master Bed)', rent: 9000 },
        { name: 'Tanvir Ahmed (Bed 2 Attached)', rent: 8000 },
        { name: 'Shakil Khan (Bed 3 Common)', rent: 7000 }
      ]
    },
    '2bed': {
      title: 'Dhanmondi Shared Flat',
      month: 'November 2026',
      baseRent: 18000,
      bills: {
        gas: 1080,
        water: 1000,
        elec: 1800,
        wifi: 1200,
        maid: 2500,
        waste: 500
      },
      roommates: [
        { name: 'Fahim Hasan (Master Bed)', rent: 10000 },
        { name: 'Arifur Rahman (Bed 2)', rent: 8000 }
      ]
    },
    '4bed': {
      title: 'Rajshahi University Student Mess',
      month: 'November 2026',
      baseRent: 16000,
      bills: {
        gas: 1400,
        water: 800,
        elec: 1200,
        wifi: 1000,
        maid: 2000,
        waste: 400
      },
      roommates: [
        { name: 'Sabbir Hossain (Seat 1)', rent: 4000 },
        { name: 'Mehedi Hasan (Seat 2)', rent: 4000 },
        { name: 'Nahid Parvez (Seat 3)', rent: 4000 },
        { name: 'Zubair Al-Mamun (Seat 4)', rent: 4000 }
      ]
    }
  };

  // State
  let currentRoommates = [...presets['3bed'].roommates];

  // DOM Elements
  const titleInput = document.getElementById('calc-title');
  const monthInput = document.getElementById('calc-month');
  const baseRentInput = document.getElementById('calc-base-rent');
  const billGas = document.getElementById('bill-gas');
  const billWater = document.getElementById('bill-water');
  const billElec = document.getElementById('bill-elec');
  const billWifi = document.getElementById('bill-wifi');
  const billMaid = document.getElementById('bill-maid');
  const billWaste = document.getElementById('bill-waste');
  
  const roommatesContainer = document.getElementById('roommates-container');
  const addRoommateBtn = document.getElementById('add-roommate-btn');
  const allocatedRentSumEl = document.getElementById('allocated-rent-sum');

  const resTotalExpense = document.getElementById('res-total-expense');
  const resTotalRent = document.getElementById('res-total-rent');
  const resTotalBills = document.getElementById('res-total-bills');
  const resPerPersonBill = document.getElementById('res-per-person-bill');
  const memberResultsList = document.getElementById('member-results-list');
  const clipboardPreview = document.getElementById('clipboard-preview');
  const copySummaryBtn = document.getElementById('copy-summary-btn');

  // Preset buttons
  const preset3bed = document.getElementById('preset-3bed');
  const preset2bed = document.getElementById('preset-2bed');
  const preset4bed = document.getElementById('preset-4bed');

  function formatBDT(amount) {
    return '৳' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
  }

  function loadPreset(presetKey) {
    const data = presets[presetKey];
    if (!data) return;

    [preset3bed, preset2bed, preset4bed].forEach(b => {
      if (b) b.classList.remove('active');
    });
    if (presetKey === '3bed' && preset3bed) preset3bed.classList.add('active');
    if (presetKey === '2bed' && preset2bed) preset2bed.classList.add('active');
    if (presetKey === '4bed' && preset4bed) preset4bed.classList.add('active');

    titleInput.value = data.title;
    monthInput.value = data.month;
    baseRentInput.value = data.baseRent;

    billGas.value = data.bills.gas;
    billWater.value = data.bills.water;
    billElec.value = data.bills.elec;
    billWifi.value = data.bills.wifi;
    billMaid.value = data.bills.maid;
    billWaste.value = data.bills.waste;

    currentRoommates = JSON.parse(JSON.stringify(data.roommates));
    renderRoommateRows();
    calculateAndRender();
  }

  // Preset event listeners
  if (preset3bed) preset3bed.addEventListener('click', () => loadPreset('3bed'));
  if (preset2bed) preset2bed.addEventListener('click', () => loadPreset('2bed'));
  if (preset4bed) preset4bed.addEventListener('click', () => loadPreset('4bed'));

  // Render input rows for roommates
  function renderRoommateRows() {
    roommatesContainer.innerHTML = '';
    currentRoommates.forEach((m, idx) => {
      const row = document.createElement('div');
      row.className = 'roommate-row';
      row.innerHTML = `
        <div class="form-group" style="margin-bottom: 0;">
          <label style="font-size: 0.78rem; margin-bottom: 2px;">Name / Bed Position</label>
          <input type="text" class="roommate-name" data-idx="${idx}" value="${m.name}" placeholder="e.g. Shakil (Bed 2)" />
        </div>
        <div class="form-group" style="margin-bottom: 0;">
          <label style="font-size: 0.78rem; margin-bottom: 2px;">Room Rent (৳)</label>
          <input type="number" class="roommate-rent" data-idx="${idx}" value="${m.rent}" min="0" step="100" />
        </div>
        <div>
          <label style="font-size: 0.78rem; margin-bottom: 2px; visibility: hidden;">Del</label>
          <button type="button" class="btn-remove-row" data-idx="${idx}" title="Remove Roommate" aria-label="Remove Roommate">✕</button>
        </div>
      `;

      // Input changes
      const nameInput = row.querySelector('.roommate-name');
      const rentInput = row.querySelector('.roommate-rent');
      const delBtn = row.querySelector('.btn-remove-row');

      nameInput.addEventListener('input', (e) => {
        currentRoommates[idx].name = e.target.value;
        calculateAndRender();
      });

      rentInput.addEventListener('input', (e) => {
        currentRoommates[idx].rent = parseFloat(e.target.value) || 0;
        calculateAndRender();
      });

      delBtn.addEventListener('click', () => {
        if (currentRoommates.length <= 1) {
          alert('You must have at least 1 person in the calculation.');
          return;
        }
        currentRoommates.splice(idx, 1);
        renderRoommateRows();
        calculateAndRender();
      });

      roommatesContainer.appendChild(row);
    });
  }

  // Add Roommate
  if (addRoommateBtn) {
    addRoommateBtn.addEventListener('click', () => {
      const newIdx = currentRoommates.length + 1;
      const baseRent = parseFloat(baseRentInput.value) || 0;
      const avgRent = Math.round(baseRent / (currentRoommates.length + 1));
      currentRoommates.push({
        name: `Flatmate ${newIdx}`,
        rent: avgRent
      });
      renderRoommateRows();
      calculateAndRender();
    });
  }

  // Live recalculate on any bill or rent change
  [
    titleInput, monthInput, baseRentInput,
    billGas, billWater, billElec, billWifi, billMaid, billWaste
  ].forEach(input => {
    if (input) {
      input.addEventListener('input', () => {
        calculateAndRender();
      });
    }
  });

  // Calculate & update DOM
  function calculateAndRender() {
    const title = titleInput.value.trim() || 'Flatshare Calculation';
    const month = monthInput.value.trim() || 'Current Month';
    const baseRent = parseFloat(baseRentInput.value) || 0;

    const gas = parseFloat(billGas.value) || 0;
    const water = parseFloat(billWater.value) || 0;
    const elec = parseFloat(billElec.value) || 0;
    const wifi = parseFloat(billWifi.value) || 0;
    const maid = parseFloat(billMaid.value) || 0;
    const waste = parseFloat(billWaste.value) || 0;

    const totalBills = gas + water + elec + wifi + maid + waste;
    const totalExpense = baseRent + totalBills;

    const numMembers = currentRoommates.length || 1;
    const perPersonUtility = Math.round(totalBills / numMembers);

    // Sum allocated rent
    const sumAllocated = currentRoommates.reduce((acc, m) => acc + (parseFloat(m.rent) || 0), 0);
    const rentDiff = baseRent - sumAllocated;

    if (rentDiff === 0) {
      allocatedRentSumEl.textContent = formatBDT(sumAllocated) + ' (Matches Rent ✓)';
      allocatedRentSumEl.style.color = 'var(--color-primary)';
    } else if (rentDiff > 0) {
      allocatedRentSumEl.textContent = `${formatBDT(sumAllocated)} (৳${rentDiff.toLocaleString('en-IN')} unallocated)`;
      allocatedRentSumEl.style.color = '#b45309';
    } else {
      allocatedRentSumEl.textContent = `${formatBDT(sumAllocated)} (৳${Math.abs(rentDiff).toLocaleString('en-IN')} over)`;
      allocatedRentSumEl.style.color = '#dc2626';
    }

    // Top Totals
    resTotalExpense.textContent = formatBDT(totalExpense);
    resTotalRent.textContent = formatBDT(baseRent);
    resTotalBills.textContent = formatBDT(totalBills);
    resPerPersonBill.textContent = `${formatBDT(perPersonUtility)} / person (${numMembers} total)`;

    // Member Results Cards
    memberResultsList.innerHTML = '';
    const breakdown = currentRoommates.map((m, idx) => {
      const roomRent = parseFloat(m.rent) || 0;
      // Last person takes remainder to avoid rounding mismatch
      const myUtility = idx === numMembers - 1
        ? totalBills - (perPersonUtility * (numMembers - 1))
        : perPersonUtility;
      const totalPayable = roomRent + myUtility;

      const card = document.createElement('div');
      card.className = 'member-result-card';
      card.innerHTML = `
        <div>
          <div class="member-result-name">${m.name || `Flatmate ${idx + 1}`}</div>
          <div class="member-result-sub">
            Room Rent: <strong>${formatBDT(roomRent)}</strong> + Shared Bills: <strong>${formatBDT(myUtility)}</strong>
          </div>
        </div>
        <div class="member-result-amount">
          ${formatBDT(totalPayable)}
        </div>
      `;
      memberResultsList.appendChild(card);

      return {
        name: m.name || `Flatmate ${idx + 1}`,
        roomRent,
        myUtility,
        totalPayable
      };
    });

    // Formatted Messenger / WhatsApp summary
    let summary = `🏡 *NeerThikana Flat Expense Split - ${month}*\n`;
    summary += `📍 *Flat:* ${title}\n`;
    summary += `───────────────────────────────────\n`;
    summary += `💰 *Base Flat Rent:* ${formatBDT(baseRent)}\n`;
    summary += `💡 *Shared Utilities:* ${formatBDT(totalBills)}\n`;
    if (gas > 0) summary += `   • Gas Bill: ${formatBDT(gas)}\n`;
    if (water > 0) summary += `   • WASA Water: ${formatBDT(water)}\n`;
    if (elec > 0) summary += `   • Electricity: ${formatBDT(elec)}\n`;
    if (wifi > 0) summary += `   • WiFi Internet: ${formatBDT(wifi)}\n`;
    if (maid > 0) summary += `   • Maid Khala Salary: ${formatBDT(maid)}\n`;
    if (waste > 0) summary += `   • Cleaning & Waste: ${formatBDT(waste)}\n`;
    summary += `📊 *Total Monthly Expense:* ${formatBDT(totalExpense)}\n`;
    summary += `───────────────────────────────────\n`;
    summary += `👥 *Individual Payable Shares (Rent + Bills):*\n`;

    breakdown.forEach((mb, i) => {
      summary += `${i + 1}. *${mb.name}*: ${formatBDT(mb.totalPayable)} (Rent ${formatBDT(mb.roomRent)} + Bills ${formatBDT(mb.myUtility)})\n`;
    });

    summary += `───────────────────────────────────\n`;
    summary += `Generated via NeerThikana Smart Rental Bangladesh`;

    clipboardPreview.textContent = summary;
  }

  // Copy to clipboard
  if (copySummaryBtn) {
    copySummaryBtn.addEventListener('click', async () => {
      const text = clipboardPreview.textContent;
      try {
        await navigator.clipboard.writeText(text);
        const originalHTML = copySummaryBtn.innerHTML;
        copySummaryBtn.innerHTML = `<span>✅</span> Copied!`;
        copySummaryBtn.classList.remove('btn-primary');
        copySummaryBtn.classList.add('btn-success');
        setTimeout(() => {
          copySummaryBtn.innerHTML = originalHTML;
          copySummaryBtn.classList.add('btn-primary');
          copySummaryBtn.classList.remove('btn-success');
        }, 2500);
      } catch (err) {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        alert('Copied summary to clipboard!');
      }
    });
  }

  // Initial load
  loadPreset('3bed');
});
