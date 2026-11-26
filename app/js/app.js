// Copper Jar app shell: hash routing between the six pages, the month
// switcher, modal forms for entries/bills/goals, CSV import & export,
// and the 50/30/20 sliders. Everything runs locally; state lives in
// localStorage via store.js.

import {
  availableMonths, catById, expenseCats, incomeCats, loadState, money,
  monthName, newId, prettyDate, resetState, saveState, shiftMonth,
} from './store.js';
import { activityView, billsView, budgetsView, esc, goalsView, overviewView, planView } from './views.js';

let state = loadState();
let months = availableMonths(state);
let monthKey = months.length ? months[months.length - 1] : new Date().toISOString().slice(0, 7);
const filters = { query: '', cat: 'all' };

const appEl = document.getElementById('app');
const monthLabel = document.getElementById('month-label');
const modalRoot = document.getElementById('modal-root');

function todayIso() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function persist() {
  saveState(state);
  months = availableMonths(state);
}

function route() {
  const hash = location.hash || '#/';
  const today = todayIso();
  let html;
  let nav = 'overview';
  if (hash.startsWith('#/activity')) { html = activityView(state, monthKey, filters); nav = 'activity'; }
  else if (hash.startsWith('#/budgets')) { html = budgetsView(state, monthKey); nav = 'budgets'; }
  else if (hash.startsWith('#/bills')) { html = billsView(state, today); nav = 'bills'; }
  else if (hash.startsWith('#/goals')) { html = goalsView(state, monthKey); nav = 'goals'; }
  else if (hash.startsWith('#/plan')) { html = planView(state, monthKey); nav = 'plan'; }
  else { html = overviewView(state, monthKey, today); nav = 'overview'; }
  appEl.innerHTML = html;
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));
  monthLabel.textContent = monthName(monthKey);
  document.getElementById('month-prev').disabled = months.length > 0 && monthKey <= months[0];
  document.getElementById('month-next').disabled = months.length > 0 && monthKey >= months[months.length - 1];
  wirePage();
}

function wirePage() {
  const search = document.getElementById('tx-search');
  if (search) {
    search.addEventListener('input', () => {
      filters.query = search.value;
      const pos = search.selectionStart;
      route();
      const again = document.getElementById('tx-search');
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    });
  }
  const catSel = document.getElementById('tx-cat');
  if (catSel) catSel.addEventListener('change', () => { filters.cat = catSel.value; route(); });
  const csvInput = document.getElementById('csv-file');
  if (csvInput) csvInput.addEventListener('change', () => importCsv(csvInput.files[0]));
  wirePlanSliders();
}

function wirePlanSliders() {
  const ids = ['needs', 'wants', 'savings'];
  const els = ids.map((k) => document.getElementById('plan-' + k));
  if (els.some((e) => !e)) return;
  const totalEl = document.getElementById('plan-total');
  const syncLabels = () => {
    ids.forEach((k, i) => {
      const label = document.getElementById('plan-' + k + '-val');
      if (label) label.textContent = els[i].value + '%';
    });
    totalEl.textContent = els.reduce((s, e) => s + Number(e.value), 0) + '%';
  };
  els.forEach((el, changed) => {
    el.addEventListener('input', () => {
      const total = els.reduce((s, e) => s + Number(e.value), 0);
      let drift = total - 100;
      const others = [0, 1, 2].filter((i) => i !== changed);
      for (const i of others) {
        if (drift === 0) break;
        const cur = Number(els[i].value);
        const next = Math.max(Number(els[i].min), Math.min(Number(els[i].max), cur - drift));
        drift -= cur - next;
        els[i].value = next;
      }
      if (drift !== 0) els[changed].value = Number(els[changed].value) - drift;
      syncLabels();
    });
  });
  syncLabels();
}

// ---------- modals ----------

function openModal(title, bodyHtml, onSubmit) {
  modalRoot.innerHTML = `<div class="modal-back"><div class="modal" role="dialog" aria-label="${esc(title)}"><h2>${esc(title)}</h2><form id="modal-form">${bodyHtml}<div class="modal-actions"><button type="button" class="btn ghost" data-action="close-modal">Cancel</button><button type="submit" class="btn copper">Save</button></div></form></div></div>`;
  document.getElementById('modal-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    onSubmit(new FormData(ev.target));
  });
  modalRoot.querySelector('.modal-back').addEventListener('click', (ev) => {
    if (ev.target.classList.contains('modal-back')) closeModal();
  });
  const first = modalRoot.querySelector('input, select, textarea');
  if (first) first.focus();
}

function closeModal() {
  modalRoot.innerHTML = '';
}

function categoryOptions(selected) {
  const group = (label, cats) => `<optgroup label="${label}">` + cats.map((c) => `<option value="${c.id}"${selected === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('') + '</optgroup>';
  return group('Money in', incomeCats) + group('Money out', expenseCats);
}

function txForm(tx) {
  const t = tx ?? { date: todayIso(), desc: '', cat: 'groceries', amount: '' };
  const isIncome = t.amount !== '' && t.amount > 0;
  const absAmount = t.amount === '' ? '' : Math.abs(t.amount);
  openModal(tx ? 'Edit entry' : 'Add entry', `
    <div class="form-grid">
      <label class="field">Date<input type="date" name="date" required value="${esc(t.date)}"></label>
      <label class="field">Type<select name="kind"><option value="expense"${isIncome ? '' : ' selected'}>Money out</option><option value="income"${isIncome ? ' selected' : ''}>Money in</option></select></label>
      <label class="field wide">Description<input type="text" name="desc" required maxlength="90" value="${esc(t.desc)}" placeholder="e.g. Weekly shop — Market Basket"></label>
      <label class="field">Category<select name="cat">${categoryOptions(t.cat)}</select></label>
      <label class="field">Amount $<input type="number" name="amount" required min="0.01" step="0.01" value="${absAmount}"></label>
    </div>`, (form) => {
    const amount = Math.abs(Number(form.get('amount')));
    const signed = form.get('kind') === 'income' ? amount : -amount;
    const data = { date: String(form.get('date')), desc: String(form.get('desc')).trim(), cat: String(form.get('cat')), amount: signed };
    if (tx) Object.assign(tx, data);
    else state.transactions.push({ id: newId('t'), ...data });
    persist();
    closeModal();
    route();
    toast(tx ? 'Entry updated.' : 'Entry added.');
  });
}

function billForm(bill) {
  const b = bill ?? { name: '', amount: '', day: 1, every: 'monthly', cat: 'utilities', autopay: false, lastPaid: null };
  openModal(bill ? 'Edit bill' : 'Add bill', `
    <div class="form-grid">
      <label class="field wide">Bill name<input type="text" name="name" required maxlength="80" value="${esc(b.name)}" placeholder="e.g. Broadband — FastFibre"></label>
      <label class="field">Amount $<input type="number" name="amount" required min="0.01" step="0.01" value="${b.amount}"></label>
      <label class="field">Due day of month<input type="number" name="day" required min="1" max="31" step="1" value="${b.day}"></label>
      <label class="field">Repeats<select name="every"><option value="monthly"${b.every === 'monthly' ? ' selected' : ''}>Monthly</option><option value="quarterly"${b.every === 'quarterly' ? ' selected' : ''}>Quarterly</option><option value="yearly"${b.every === 'yearly' ? ' selected' : ''}>Yearly</option></select></label>
      <label class="field">Category<select name="cat">${expenseCats.map((c) => `<option value="${c.id}"${b.cat === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label class="checkrow wide"><input type="checkbox" name="autopay"${b.autopay ? ' checked' : ''}> Paid automatically (autopay)</label>
    </div>`, (form) => {
    const data = {
      name: String(form.get('name')).trim(),
      amount: Math.abs(Number(form.get('amount'))),
      day: Math.max(1, Math.min(31, Number(form.get('day')) || 1)),
      every: String(form.get('every')),
      cat: String(form.get('cat')),
      autopay: form.get('autopay') === 'on',
    };
    if (bill) Object.assign(bill, data);
    else state.bills.push({ id: newId('b'), ...data, lastPaid: null });
    persist();
    closeModal();
    route();
    toast(bill ? 'Bill updated.' : 'Bill added.');
  });
}

function goalForm(goal) {
  const g = goal ?? { name: '', target: '', saved: 0, deadline: '2027-12' };
  openModal(goal ? 'Edit goal' : 'Add goal', `
    <div class="form-grid">
      <label class="field wide">Goal name<input type="text" name="name" required maxlength="70" value="${esc(g.name)}" placeholder="e.g. Emergency fund"></label>
      <label class="field">Target $<input type="number" name="target" required min="1" step="1" value="${g.target}"></label>
      <label class="field">Saved so far $<input type="number" name="saved" required min="0" step="1" value="${g.saved}"></label>
      <label class="field">Reach it by (month)<input type="month" name="deadline" required value="${esc(g.deadline)}"></label>
    </div>`, (form) => {
    const data = {
      name: String(form.get('name')).trim(),
      target: Math.abs(Number(form.get('target'))),
      saved: Math.max(0, Number(form.get('saved')) || 0),
      deadline: String(form.get('deadline')),
    };
    if (goal) Object.assign(goal, data);
    else state.goals.push({ id: newId('g'), ...data });
    persist();
    closeModal();
    route();
    toast(goal ? 'Goal updated.' : 'Goal added.');
  });
}

function contributeForm(goal) {
  openModal('Add money — ' + goal.name, `
    <p class="muted">Currently ${money(goal.saved)} of ${money(goal.target)}. This adds to the goal total; record the matching transfer in Activity if you want it in the monthly figures too.</p>
    <label class="field">Amount $<input type="number" name="amount" required min="0.01" step="0.01" value="50"></label>`, (form) => {
    goal.saved += Math.abs(Number(form.get('amount')));
    persist();
    closeModal();
    route();
    toast('Added to ' + goal.name + '.');
  });
}

// ---------- CSV ----------

function exportCsv() {
  const lines = ['date,description,category,amount'];
  const sorted = [...state.transactions].sort((a, b) => (a.date < b.date ? -1 : 1));
  for (const t of sorted) {
    const desc = '"' + t.desc.replaceAll('"', '""') + '"';
    lines.push(`${t.date},${desc},${t.cat},${t.amount.toFixed(2)}`);
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'copper-jar-activity.csv';
  a.click();
  URL.revokeObjectURL(url);
  toast('CSV exported (' + sorted.length + ' entries).');
}

function parseCsvLine(line) {
  const cells = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { cells.push(cur); cur = ''; }
    else cur += ch;
  }
  cells.push(cur);
  return cells;
}

function importCsv(file) {
  if (!file) return;
  file.text().then((text) => {
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
    let added = 0;
    let skipped = 0;
    for (const line of lines.slice(1)) {
      const [date, desc, cat, amountRaw] = parseCsvLine(line);
      const amount = Number(amountRaw);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !desc || !catById.has(cat) || !Number.isFinite(amount) || amount === 0) {
        skipped++;
        continue;
      }
      state.transactions.push({ id: newId('t'), date, desc: desc.trim(), cat, amount });
      added++;
    }
    persist();
    route();
    toast(`Imported ${added} entries${skipped ? `, skipped ${skipped} rows` : ''}.`);
  }).catch(() => toast('That file could not be read.'));
}

// ---------- global actions ----------

document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  if (action === 'close-modal') closeModal();
  else if (action === 'add-tx') txForm(null);
  else if (action === 'edit-tx') txForm(state.transactions.find((t) => t.id === id));
  else if (action === 'delete-tx') {
    const tx = state.transactions.find((t) => t.id === id);
    if (tx && confirm(`Delete “${tx.desc}” (${money(tx.amount)}) on ${prettyDate(tx.date)}?`)) {
      state.transactions = state.transactions.filter((t) => t.id !== id);
      persist(); route(); toast('Entry deleted.');
    }
  } else if (action === 'export-csv') exportCsv();
  else if (action === 'save-limit') {
    const input = document.getElementById('lim-' + id);
    const value = Math.max(0, Number(input.value) || 0);
    state.budgets[id] = value;
    persist(); route(); toast('Limit saved for ' + (catById.get(id)?.name ?? id) + '.');
  } else if (action === 'add-bill') billForm(null);
  else if (action === 'edit-bill') billForm(state.bills.find((b) => b.id === id));
  else if (action === 'delete-bill') {
    const bill = state.bills.find((b) => b.id === id);
    if (bill && confirm(`Delete the bill “${bill.name}”? Past payments stay in Activity.`)) {
      state.bills = state.bills.filter((b) => b.id !== id);
      persist(); route(); toast('Bill deleted.');
    }
  } else if (action === 'pay-bill') {
    const bill = state.bills.find((b) => b.id === id);
    if (bill) {
      const today = todayIso();
      state.transactions.push({ id: newId('t'), date: today, desc: bill.name, cat: bill.cat, amount: -Math.abs(bill.amount) });
      bill.lastPaid = today;
      persist(); route(); toast('Paid ' + bill.name + ' — recorded in Activity.');
    }
  } else if (action === 'add-goal') goalForm(null);
  else if (action === 'edit-goal') goalForm(state.goals.find((g) => g.id === id));
  else if (action === 'delete-goal') {
    const goal = state.goals.find((g) => g.id === id);
    if (goal && confirm(`Delete the goal “${goal.name}”?`)) {
      state.goals = state.goals.filter((g) => g.id !== id);
      persist(); route(); toast('Goal deleted.');
    }
  } else if (action === 'contribute') contributeForm(state.goals.find((g) => g.id === id));
  else if (action === 'save-plan') {
    state.plan = {
      needs: Number(document.getElementById('plan-needs').value),
      wants: Number(document.getElementById('plan-wants').value),
      savings: Number(document.getElementById('plan-savings').value),
    };
    persist(); route(); toast('Plan targets saved.');
  } else if (action === 'reset-plan') {
    state.plan = { needs: 50, wants: 30, savings: 20 };
    persist(); route(); toast('Targets back to 50/30/20.');
  }
});

document.getElementById('month-prev').addEventListener('click', () => { monthKey = shiftMonth(monthKey, -1); route(); });
document.getElementById('month-next').addEventListener('click', () => { monthKey = shiftMonth(monthKey, 1); route(); });
document.getElementById('reset-demo').addEventListener('click', () => {
  if (confirm('Reset Copper Jar to the demo household data? Your changes in this browser will be replaced.')) {
    state = resetState();
    months = availableMonths(state);
    monthKey = months[months.length - 1];
    filters.query = '';
    filters.cat = 'all';
    route();
    toast('Demo data restored.');
  }
});
window.addEventListener('hashchange', route);
route();
