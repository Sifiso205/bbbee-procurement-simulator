const STORAGE_KEY = 'procurescore_za_vendors_v1';
const TARGET_KEY = 'procurescore_za_target_v1';

// Official Amended B-BBEE Codes Recognition Percentages
const LEVEL_RECOGNITION = {
  1: 1.35,
  2: 1.25,
  3: 1.10,
  4: 1.00,
  5: 0.80,
  6: 0.60,
  7: 0.50,
  8: 0.10,
  0: 0.00
};

let vendors = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let targetSpend = parseFloat(localStorage.getItem(TARGET_KEY)) || 1500000;

// DOM Elements
const targetInput = document.getElementById('targetInput');
const vendorForm = document.getElementById('vendorForm');
const vendorNameInput = document.getElementById('vendorName');
const vendorSpendInput = document.getElementById('vendorSpend');
const beeLevelInput = document.getElementById('beeLevel');
const isBlackOwnedInput = document.getElementById('isBlackOwned');
const isWomenOwnedInput = document.getElementById('isWomenOwned');

const vendorBody = document.getElementById('vendorBody');
const emptyState = document.getElementById('emptyState');
const searchInput = document.getElementById('searchInput');

const loadDemoBtn = document.getElementById('loadDemoBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const clearAllBtn = document.getElementById('clearAllBtn');

targetInput.value = targetSpend;

function calculateVendorRecognition(vendor) {
  const baseFactor = LEVEL_RECOGNITION[vendor.level] ?? 0;
  // 1.2x enhancement multiplier for 51%+ Black-Owned suppliers per Statement 400
  const boEnhancement = (vendor.blackOwned && vendor.level > 0) ? 1.2 : 1.0;
  const effectiveFactor = baseFactor * boEnhancement;
  const recognizedAmount = vendor.spend * effectiveFactor;

  return {
    basePct: Math.round(baseFactor * 100),
    effectivePct: Math.round(effectiveFactor * 100),
    recognizedAmount
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(vendors));
  localStorage.setItem(TARGET_KEY, targetSpend.toString());
}

function formatZAR(amount) {
  return 'R ' + amount.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function renderDashboard() {
  const query = searchInput.value.trim().toLowerCase();
  const filtered = vendors.filter(v => v.name.toLowerCase().includes(query));

  let activeCount = 0;
  let totalRawSpend = 0;
  let totalRecognizedSpend = 0;
  let boSpend = 0;
  let bwoSpend = 0;

  vendors.forEach(v => {
    if (!v.active) return;
    activeCount++;
    const calc = calculateVendorRecognition(v);
    totalRawSpend += v.spend;
    totalRecognizedSpend += calc.recognizedAmount;
    if (v.blackOwned) boSpend += v.spend;
    if (v.womenOwned) bwoSpend += v.spend;
  });

  // Update KPI Cards
  document.getElementById('kpiRawSpend').textContent = formatZAR(totalRawSpend);
  document.getElementById('kpiVendorCount').textContent = `${activeCount} active ${activeCount === 1 ? 'supplier' : 'suppliers'}`;

  document.getElementById('kpiRecognizedSpend').textContent = formatZAR(totalRecognizedSpend);
  const effectiveRatio = totalRawSpend > 0 ? (totalRecognizedSpend / totalRawSpend) * 100 : 0;
  document.getElementById('kpiEffectiveRatio').textContent = `${effectiveRatio.toFixed(1)}% effective recognition`;

  document.getElementById('kpiBoSpend').textContent = formatZAR(boSpend);
  const boShare = totalRawSpend > 0 ? (boSpend / totalRawSpend) * 100 : 0;
  document.getElementById('kpiBoShare').textContent = `${boShare.toFixed(1)}% of total spend`;

  document.getElementById('kpiBwoSpend').textContent = formatZAR(bwoSpend);
  const bwoShare = totalRawSpend > 0 ? (bwoSpend / totalRawSpend) * 100 : 0;
  document.getElementById('kpiBwoShare').textContent = `${bwoShare.toFixed(1)}% of total spend`;

  // Update Target Progress Bar
  const pctAchieved = targetSpend > 0 ? (totalRecognizedSpend / targetSpend) * 100 : 0;
  const clampedPct = Math.min(pctAchieved, 100);
  const gap = Math.max(0, targetSpend - totalRecognizedSpend);

  document.getElementById('progressText').textContent = `${pctAchieved.toFixed(1)}% of Target Achieved`;
  document.getElementById('gapText').textContent = gap === 0 ? 'Target Surpassed!' : `Gap: ${formatZAR(gap)}`;

  const bar = document.getElementById('targetProgressBar');
  bar.style.width = `${clampedPct}%`;
  bar.style.backgroundColor = pctAchieved >= 100 ? '#0f766e' : '#1e3a8a';

  const statusPill = document.getElementById('statusPill');
  if (pctAchieved >= 100) {
    statusPill.className = 'pill pill-ok';
    statusPill.textContent = 'Target Achieved';
  } else {
    statusPill.className = 'pill pill-warn';
    statusPill.textContent = 'Below Target';
  }

  // Render Table
  vendorBody.innerHTML = '';
  emptyState.style.display = filtered.length === 0 ? 'block' : 'none';

  filtered.forEach(vendor => {
    const calc = calculateVendorRecognition(vendor);
    const levelLabel = vendor.level === 0 ? 'Non-Compliant' : `Level ${vendor.level}`;
    const pillClass = vendor.level >= 1 && vendor.level <= 3 ? 'pill-ok' : (vendor.level >= 4 && vendor.level <= 6 ? 'pill-warn' : 'pill-danger');

    const tags = [];
    if (vendor.blackOwned) tags.push('51%+ BO (1.2x)');
    if (vendor.womenOwned) tags.push('30%+ BWO');

    const tr = document.createElement('tr');
    if (!vendor.active) tr.className = 'row-inactive';

    tr.innerHTML = `
      <td>
        <input type="checkbox" class="toggle-cb" data-id="${vendor.id}" ${vendor.active ? 'checked' : ''} aria-label="Toggle supplier" />
      </td>
      <td>
        <span class="emp-name">${escapeHtml(vendor.name)}</span>
        <span class="meta-sub">${tags.length > 0 ? tags.join(' · ') : 'Standard Supplier'}</span>
      </td>
      <td>
        <span class="pill ${pillClass}">${levelLabel}</span>
        <span class="meta-sub" style="display:block;margin-top:2px;">${calc.effectivePct}% rate</span>
      </td>
      <td>${formatZAR(vendor.spend)}</td>
      <td><strong>${formatZAR(calc.recognizedAmount)}</strong></td>
      <td>
        <button class="delete-btn" data-id="${vendor.id}" title="Delete supplier" aria-label="Delete supplier">✕</button>
      </td>
    `;
    vendorBody.appendChild(tr);
  });
}

// Event Listeners
targetInput.addEventListener('input', () => {
  targetSpend = Math.max(0, parseFloat(targetInput.value) || 0);
  saveState();
  renderDashboard();
});

vendorForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const newVendor = {
    id: Date.now().toString(),
    name: vendorNameInput.value.trim(),
    spend: parseFloat(vendorSpendInput.value),
    level: parseInt(beeLevelInput.value, 10),
    blackOwned: isBlackOwnedInput.checked,
    womenOwned: isWomenOwnedInput.checked,
    active: true
  };
  vendors.unshift(newVendor);
  saveState();
  renderDashboard();

  vendorNameInput.value = '';
  vendorSpendInput.value = '';
  isBlackOwnedInput.checked = false;
  isWomenOwnedInput.checked = false;
});

vendorBody.addEventListener('change', (e) => {
  if (!e.target.classList.contains('toggle-cb')) return;
  const id = e.target.getAttribute('data-id');
  vendors = vendors.map(v => v.id === id ? { ...v, active: e.target.checked } : v);
  saveState();
  renderDashboard();
});

vendorBody.addEventListener('click', (e) => {
  const btn = e.target.closest('.delete-btn');
  if (!btn) return;
  const id = btn.getAttribute('data-id');
  vendors = vendors.filter(v => v.id !== id);
  saveState();
  renderDashboard();
});

searchInput.addEventListener('input', renderDashboard);

clearAllBtn.addEventListener('click', () => {
  if (vendors.length === 0) return;
  vendors = [];
  saveState();
  renderDashboard();
});

loadDemoBtn.addEventListener('click', () => {
  vendors = [
    { id: '201', name: 'Algoa Precision Engineering', spend: 480000, level: 1, blackOwned: true, womenOwned: true, active: true },
    { id: '202', name: 'Nelson Bay Logistics Group', spend: 350000, level: 2, blackOwned: true, womenOwned: false, active: true },
    { id: '203', name: 'Cape Metro Office Tech', spend: 210000, level: 4, blackOwned: false, womenOwned: false, active: true },
    { id: '204', name: 'Legacy Packaging Imports', spend: 290000, level: 8, blackOwned: false, womenOwned: false, active: false }
  ];
  saveState();
  renderDashboard();
});

exportCsvBtn.addEventListener('click', () => {
  if (vendors.length === 0) {
    alert('Add at least one supplier or load sample vendors before exporting.');
    return;
  }
  const headers = ['Active', 'Supplier Name', 'B-BBEE Level', '51%+ Black-Owned', '30%+ Women-Owned', 'Effective Rate (%)', 'Raw Spend (ZAR)', 'Recognized Spend (ZAR)'];
  const rows = vendors.map(v => {
    const calc = calculateVendorRecognition(v);
    return [
      v.active ? 'Yes' : 'No',
      `"${v.name.replace(/"/g, '""')}"`,
      v.level === 0 ? 'Non-Compliant' : `Level ${v.level}`,
      v.blackOwned ? 'Yes' : 'No',
      v.womenOwned ? 'Yes' : 'No',
      `${calc.effectivePct}%`,
      v.spend.toFixed(2),
      calc.recognizedAmount.toFixed(2)
    ].join(',');
  });
  const csvContent = [headers.join(','), ...rows].join(String.fromCharCode(10));
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const todayStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `ProcureScore_ZA_${todayStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
});

renderDashboard();
