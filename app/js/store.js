// Copper Jar store: loads and saves the household's data in localStorage,
// and provides the money maths every view shares (month totals, category
// sums, budget status, bill due dates, goal pacing).

import { CATEGORIES, seedState } from './seed.js';

const STORAGE_KEY = 'copper-jar-v1';

export const catById = new Map(CATEGORIES.map((c) => [c.id, c]));
export const expenseCats = CATEGORIES.filter((c) => c.kind === 'expense');
export const incomeCats = CATEGORIES.filter((c) => c.kind === 'income');

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.transactions)) return parsed;
    }
  } catch {
    // Corrupt or unavailable storage: fall through to the demo seed.
  }
  const fresh = seedState();
  saveState(fresh);
  return fresh;
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked: the site still works for this session.
  }
}

export function resetState() {
  const fresh = seedState();
  saveState(fresh);
  return fresh;
}

export function newId(prefix) {
  return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
}

// ---------- formatting ----------

const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function money(value) {
  return moneyFmt.format(value);
}

export function signedMoney(value) {
  const text = moneyFmt.format(Math.abs(value));
  return (value < 0 ? '−' : '+') + text;
}

export function monthName(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function prettyDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ---------- month helpers ----------

export function monthOf(isoDate) {
  return isoDate.slice(0, 7);
}

export function availableMonths(state) {
  const set = new Set(state.transactions.map((t) => monthOf(t.date)));
  return [...set].sort();
}

export function shiftMonth(monthKey, delta) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

export function txInMonth(state, monthKey) {
  return state.transactions
    .filter((t) => monthOf(t.date) === monthKey)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

// ---------- money maths ----------

export function monthTotals(state, monthKey) {
  let income = 0;
  let spending = 0; // everyday spending, savings transfers excluded
  let saved = 0;
  for (const t of state.transactions) {
    if (monthOf(t.date) !== monthKey) continue;
    if (t.amount > 0) income += t.amount;
    else if (t.cat === 'savings') saved += -t.amount;
    else spending += -t.amount;
  }
  return { income, spending, saved, leftover: income - spending - saved };
}

export function categorySpend(state, monthKey) {
  const totals = new Map();
  for (const t of state.transactions) {
    if (monthOf(t.date) !== monthKey || t.amount >= 0) continue;
    totals.set(t.cat, (totals.get(t.cat) ?? 0) + -t.amount);
  }
  return totals;
}

export function bucketTotals(state, monthKey) {
  const out = { needs: 0, wants: 0, savings: 0 };
  for (const t of state.transactions) {
    if (monthOf(t.date) !== monthKey || t.amount >= 0) continue;
    const cat = catById.get(t.cat);
    if (cat && cat.bucket) out[cat.bucket] += -t.amount;
  }
  return out;
}

export function lastMonths(state, endKey, count) {
  const keys = [];
  for (let i = count - 1; i >= 0; i--) keys.push(shiftMonth(endKey, -i));
  return keys.map((key) => ({ key, ...monthTotals(state, key) }));
}

// ---------- bills ----------

export function nextDue(bill, todayIso) {
  const step = bill.every === 'quarterly' ? 3 : bill.every === 'yearly' ? 12 : 1;
  const dueIn = (y, m) => {
    const day = Math.min(bill.day, new Date(y, m, 0).getDate());
    return y + '-' + String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  };
  // Anchor the cycle on the last payment when there is one, so a
  // quarterly bill paid in July next falls due in October, then January.
  let anchor = todayIso;
  if (bill.lastPaid) {
    const [ly, lm] = bill.lastPaid.split('-').map(Number);
    const next = new Date(ly, lm - 1 + step, 1);
    anchor = next.getFullYear() + '-' + String(next.getMonth() + 1).padStart(2, '0') + '-01';
  }
  let [y, m] = anchor.split('-').map(Number);
  for (let guard = 0; guard < 40; guard++) {
    const candidate = dueIn(y, m);
    if (!bill.lastPaid || candidate > bill.lastPaid) return candidate;
    const next = new Date(y, m - 1 + step, 1);
    y = next.getFullYear();
    m = next.getMonth() + 1;
  }
  return todayIso;
}

export function daysUntil(iso, todayIso) {
  const a = Date.parse(iso + 'T00:00:00');
  const b = Date.parse(todayIso + 'T00:00:00');
  return Math.round((a - b) / 86400000);
}

// ---------- goals ----------

export function monthsBetween(fromKey, toKey) {
  const [fy, fm] = fromKey.split('-').map(Number);
  const [ty, tm] = toKey.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function goalPacing(goal, currentKey) {
  const remaining = Math.max(0, goal.target - goal.saved);
  const months = Math.max(1, monthsBetween(currentKey, goal.deadline));
  return { remaining, months, perMonth: remaining / months, pct: goal.target > 0 ? (goal.saved / goal.target) * 100 : 0 };
}
