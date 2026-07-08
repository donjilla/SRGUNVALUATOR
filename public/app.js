const form = document.getElementById('intake-form');

const dropzone = document.getElementById('dropzone');
const photoInput = document.getElementById('photo-input');
const dropzoneLabel = document.getElementById('dropzone-label');
const photoPreview = document.getElementById('photo-preview');

const resultEmpty = document.getElementById('result-empty');
const researchFlow = document.getElementById('research-flow');
const promptBox = document.getElementById('prompt-box');
const ticket = document.getElementById('ticket');

const ledgerBody = document.getElementById('ledger-body');

let currentPhotoDataUrl = null;
let currentIntake = null;

// ---------- photo handling ----------

dropzone.addEventListener('click', () => photoInput.click());

['dragover', 'dragenter'].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.add('drag-over');
  })
);
['dragleave', 'drop'].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
  })
);
dropzone.addEventListener('drop', (e) => {
  const file = e.dataTransfer.files[0];
  if (file) handlePhotoFile(file);
});
photoInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) handlePhotoFile(file);
});

function handlePhotoFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1000;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      currentPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.8);
      photoPreview.src = currentPhotoDataUrl;
      photoPreview.hidden = false;
      dropzoneLabel.hidden = true;
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

// ---------- step 1: build the research prompt ----------

function buildPrompt(f) {
  return `You are helping FFL dealer staff at a survival/preparedness retailer estimate the current fair market value of a used firearm for internal buy, sell, and trade-in decisions.

Firearm details:
- Make: ${f.make}
- Model: ${f.model}
- Caliber/gauge: ${f.caliber || 'not specified'}
- Type: ${f.type || 'not specified'}
- Approx. year/era: ${f.year || 'not specified'}
- Stated condition: ${f.condition || 'not specified — I can attach a photo if that helps'}
- Notable accessories/modifications: ${f.accessories || 'none noted'}
- Additional notes: ${f.notes || 'none'}

Please research current market value using web search. Prioritize actual completed/sold listings over active asking prices where you can find them (e.g. GunBroker completed auctions, GunsAmerica sold listings, Rock Island Auction Company or other auction house past results, Guns.com sold listings) — note clearly whether each comparable is a confirmed sale or an asking price. Factor in condition, collector or rarity considerations, and current demand trends for this model.

Give me:
1. An estimated value range (low–high, USD)
2. A few comparable listings with source, price, and whether sold or asking
3. Brief reasoning
4. An overall confidence level (low / medium / high)
5. Any caveats I should know (import marks, NFA status, collector value, etc.)`;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  currentIntake = {
    make: fd.get('make')?.trim(),
    model: fd.get('model')?.trim(),
    caliber: fd.get('caliber')?.trim(),
    type: fd.get('type'),
    year: fd.get('year')?.trim(),
    serial: fd.get('serial')?.trim(),
    condition: fd.get('condition'),
    accessories: fd.get('accessories')?.trim(),
    notes: fd.get('notes')?.trim(),
    referenceValue: fd.get('referenceValue') ? Number(fd.get('referenceValue')) : null,
    staff: fd.get('staff')?.trim(),
    photoDataUrl: currentPhotoDataUrl
  };

  promptBox.value = buildPrompt(currentIntake);
  resultEmpty.hidden = true;
  researchFlow.hidden = false;
  ticket.hidden = true;

  // reset step 2 fields for a fresh lookup
  document.getElementById('low-input').value = '';
  document.getElementById('high-input').value = '';
  document.getElementById('confidence-input').value = 'medium';
  document.getElementById('notes-input').value = '';
});

// ---------- copy prompt ----------

document.getElementById('copy-prompt-btn').addEventListener('click', async () => {
  const btn = document.getElementById('copy-prompt-btn');
  promptBox.select();
  try {
    await navigator.clipboard.writeText(promptBox.value);
    btn.textContent = 'Copied ✓';
  } catch (err) {
    btn.textContent = 'Select-all done — press ⌘/Ctrl+C';
  }
  setTimeout(() => { btn.textContent = 'Copy prompt'; }, 2000);
});

// ---------- money formatting ----------

function money(n) {
  if (typeof n !== 'number' || Number.isNaN(n)) return '—';
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

// ---------- step 2: log results + save to ledger ----------

document.getElementById('save-btn').addEventListener('click', async () => {
  if (!currentIntake) return;
  const low = Number(document.getElementById('low-input').value);
  const high = Number(document.getElementById('high-input').value);

  if (!low || !high) {
    alert('Enter both a low and high estimate before saving.');
    return;
  }

  const record = {
    ...currentIntake,
    firearm: `${currentIntake.make} ${currentIntake.model}`,
    estimatedLow: low,
    estimatedHigh: high,
    confidence: document.getElementById('confidence-input').value,
    researchNotes: document.getElementById('notes-input').value.trim()
  };

  const btn = document.getElementById('save-btn');
  btn.disabled = true;
  btn.textContent = 'Saving…';

  try {
    const res = await fetch('/api/valuations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(record)
    });
    if (!res.ok) throw new Error('Save failed.');

    renderTicket(record);
    await loadLedger();
    btn.textContent = 'Saved ✓';
  } catch (err) {
    btn.textContent = 'Save failed — retry';
  } finally {
    setTimeout(() => {
      btn.disabled = false;
      btn.textContent = 'Save to ledger';
    }, 1500);
  }
});

function renderTicket(record) {
  ticket.hidden = false;

  document.getElementById('ticket-item').textContent = record.firearm;
  document.getElementById('ticket-price').textContent =
    `${money(record.estimatedLow)} – ${money(record.estimatedHigh)}`;
  document.getElementById('confidence-stamp').textContent =
    `${(record.confidence || 'medium').toUpperCase()} CONFIDENCE`;
  document.getElementById('ticket-notes').textContent = record.researchNotes || '—';

  const refWrap = document.getElementById('ticket-ref-wrap');
  if (record.referenceValue) {
    refWrap.hidden = false;
    document.getElementById('ticket-ref').textContent = money(record.referenceValue);
  } else {
    refWrap.hidden = true;
  }
}

// ---------- ledger ----------

async function loadLedger() {
  try {
    const res = await fetch('/api/valuations');
    const records = await res.json();
    renderLedger(records);
  } catch (err) {
    ledgerBody.innerHTML = `<tr><td colspan="7" class="ledger-empty">Couldn't load the ledger.</td></tr>`;
  }
}

function renderLedger(records) {
  if (!records || records.length === 0) {
    ledgerBody.innerHTML = `<tr><td colspan="7" class="ledger-empty">No valuations saved yet.</td></tr>`;
    return;
  }
  ledgerBody.innerHTML = '';
  records.forEach((r) => {
    const tr = document.createElement('tr');
    const date = new Date(r.timestamp);
    tr.innerHTML = `
      <td>${date.toLocaleDateString()}</td>
      <td>${escapeHtml(r.firearm || `${r.make || ''} ${r.model || ''}`)}</td>
      <td>${escapeHtml(r.staff || '—')}</td>
      <td class="range">${money(r.estimatedLow)} – ${money(r.estimatedHigh)}</td>
      <td>${r.referenceValue ? money(r.referenceValue) : '—'}</td>
      <td><span class="badge ${r.confidence || 'medium'}">${(r.confidence || 'medium').toUpperCase()}</span></td>
      <td><button class="del-btn" data-id="${r.id}">Remove</button></td>
    `;
    ledgerBody.appendChild(tr);
  });

  ledgerBody.querySelectorAll('.del-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Remove this valuation from the ledger?')) return;
      await fetch(`/api/valuations?id=${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
      loadLedger();
    });
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

loadLedger();
