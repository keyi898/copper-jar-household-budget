// Copper Jar views: one render function per page. Each returns an HTML
// string; app.js wires the buttons and forms through data-action
// attributes after the markup lands in the page.

import {
  bucketTotals, catById, categorySpend, daysUntil, expenseCats, goalPacing,
  lastMonths, money, monthName, monthTotals, nextDue, prettyDate, signedMoney, txInMonth,
} from './store.js';
import { donutSvg, monthlyBarsSvg } from './charts.js';

export function esc(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function budgetStatus(spent, limit) {
  if (!limit || limit <= 0) return { pct: 0, cls: '', word: 'no limit set' };
  const pct = (spent / limit) * 100;
  if (pct > 100) return { pct, cls: 'over', word: 'over budget' };
  if (pct >= 85) return { pct, cls: 'warn', word: 'nearly there' };
  return { pct, cls: '', word: 'on track' };
}

// ---------------- Overview ----------------

export function overviewView(state, monthKey, todayIso) {
  const totals = monthTotals(state, monthKey);
  const spend = categorySpend(state, monthKey);
  const slices = expenseCats
    .filter((c) => c.id !== 'savings' && (spend.get(c.id) ?? 0) > 0)
    .map((c) => ({ label: c.name, value: spend.get(c.id), color: c.color }))
    .sort((a, b) => b.value - a.value);
  const legend = slices
    .map((s) => `<li><span class="sw" style="background:${s.color}"></span>${esc(s.label)}<span class="amt">${money(s.value)}</span></li>`)
    .join('');
  const months = lastMonths(state, monthKey, 6);
  const savingsRate = totals.income > 0 ? ((totals.saved + Math.max(0, totals.leftover)) / totals.income) * 100 : 0;

  const budgetRows = expenseCats
    .map((c) => ({ cat: c, spent: spend.get(c.id) ?? 0, limit: state.budgets[c.id] ?? 0 }))
    .filter((r) => r.limit > 0)
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit)
    .slice(0, 5)
    .map((r) => {
      const st = budgetStatus(r.spent, r.limit);
      return `<div class="budget-row"><div class="budget-head"><span>${esc(r.cat.name)}</span><span class="num">${money(r.spent)} of ${money(r.limit)}</span></div><div class="bar"><i class="${st.cls}" style="width:${Math.min(100, st.pct).toFixed(1)}%"></i></div></div>`;
    })
    .join('');

  const dueSoon = state.bills
    .map((b) => ({ bill: b, due: nextDue(b, todayIso) }))
    .sort((a, b) => (a.due < b.due ? -1 : 1))
    .slice(0, 4)
    .map(({ bill, due }) => {
      const days = daysUntil(due, todayIso);
      const pill = days < 0 ? '<span class="pill over">overdue</span>' : days <= 7 ? '<span class="pill due">due soon</span>' : '<span class="pill">upcoming</span>';
      return `<tr><td>${esc(bill.name)}</td><td class="hide-phone">${prettyDate(due)}</td><td>${pill}</td><td class="amount">${money(bill.amount)}</td></tr>`;
    })
    .join('');

  const goalRows = state.goals
    .map((g) => {
      const pace = goalPacing(g, monthKey);
      return `<div class="budget-row"><div class="budget-head"><span>${esc(g.name)}</span><span class="num">${money(g.saved)} of ${money(g.target)}</span></div><div class="bar"><i class="copper" style="width:${Math.min(100, pace.pct).toFixed(1)}%"></i></div><p class="muted">${pace.pct.toFixed(0)}% there · ${money(pace.perMonth)}/month to hit ${monthName(g.deadline)}</p></div>`;
    })
    .join('');

  return `
  <h1>${monthName(monthKey)} at a glance</h1>
  <p class="lede">The Maya &amp; Jon household budget: what came in, what went out, what was put aside — and what is still unassigned.</p>
  <div class="grid grid-4" style="margin-top:1rem">
    <div class="card kpi"><div class="k-label">Income</div><div class="k-value">${money(totals.income)}</div><div class="k-note">salaries &amp; side work</div></div>
    <div class="card kpi"><div class="k-label">Spending</div><div class="k-value">${money(totals.spending)}</div><div class="k-note">everyday costs, savings aside</div></div>
    <div class="card kpi good"><div class="k-label">Put aside</div><div class="k-value">${money(totals.saved)}</div><div class="k-note">moved to savings</div></div>
    <div class="card kpi ${totals.leftover < 0 ? 'bad' : ''}"><div class="k-label">Left to assign</div><div class="k-value">${money(totals.leftover)}</div><div class="k-note">income − spending − saved</div></div>
  </div>
  <div class="insight">You kept <strong>${savingsRate.toFixed(0)}%</strong> of this month’s income (saved plus what is still unassigned). The 50/30/20 rule of thumb aims for 20% — see the <a href="#/plan">plan page</a> for the full split.</div>
  <div class="grid grid-2">
    <section class="card"><h2>Where the money went</h2>${donutSvg(slices, 'spending', money(totals.spending))}<ul class="legend">${legend}</ul></section>
    <section class="card"><h2>Last six months</h2>${monthlyBarsSvg(months, money)}<ul class="legend"><li><span class="sw" style="background:#2e7d5b"></span>Income</li><li><span class="sw" style="background:#b5651d"></span>Spending</li><li><span class="sw" style="background:#1a4a42"></span>Put aside</li></ul></section>
  </div>
  <div class="grid grid-2" style="margin-top:1rem">
    <section class="card"><h2>Budget health</h2>${budgetRows || '<p class="muted">No limits set yet.</p>'}<p><a href="#/budgets">See all budgets →</a></p></section>
    <section class="card flush"><h2 style="padding:.8rem 1rem 0">Next bills due</h2><table><thead><tr><th>Bill</th><th class="hide-phone">Due</th><th>Status</th><th class="amount">Amount</th></tr></thead><tbody>${dueSoon}</tbody></table><p style="padding:0 1rem .8rem"><a href="#/bills">All bills →</a></p></section>
  </div>
  <section class="card" style="margin-top:1rem"><h2>Savings goals</h2>${goalRows}<p><a href="#/goals">All goals →</a></p></section>`;
}

// ---------------- Activity ----------------

export function activityView(state, monthKey, filters) {
  const all = txInMonth(state, monthKey);
  const query = (filters.query ?? '').trim().toLowerCase();
  const catFilter = filters.cat ?? 'all';
  const rows = all.filter((t) => {
    if (catFilter !== 'all' && t.cat !== catFilter) return false;
    if (query && !t.desc.toLowerCase().includes(query)) return false;
    return true;
  });
  const totals = monthTotals(state, monthKey);
  const catOptions = ['<option value="all">All categories</option>']
    .concat([...catById.values()].map((c) => `<option value="${c.id}"${catFilter === c.id ? ' selected' : ''}>${esc(c.name)}</option>`))
    .join('');
  const body = rows.length
    ? rows.map((t) => {
        const cat = catById.get(t.cat);
        return `<tr><td>${prettyDate(t.date)}</td><td>${esc(t.desc)}</td><td class="hide-phone"><span class="pill">${esc(cat ? cat.name : t.cat)}</span></td><td class="amount ${t.amount >= 0 ? 'pos' : 'neg'}">${signedMoney(t.amount)}</td><td style="white-space:nowrap"><button type="button" class="btn small ghost" data-action="edit-tx" data-id="${t.id}">Edit</button> <button type="button" class="btn small danger" data-action="delete-tx" data-id="${t.id}">Delete</button></td></tr>`;
      }).join('')
    : '<tr><td colspan="5" class="empty">Nothing matches. Try another search, or add the first entry for this month.</td></tr>';

  return `
  <h1>Activity — ${monthName(monthKey)}</h1>
  <p class="lede">Every dollar in and out for the month. Add, edit or delete entries; the overview, budgets and plan update straight away.</p>
  <div class="toolbar">
    <button type="button" class="btn copper" data-action="add-tx">+ Add entry</button>
    <input type="search" id="tx-search" placeholder="Search descriptions…" value="${esc(filters.query ?? '')}" aria-label="Search descriptions">
    <select id="tx-cat" aria-label="Filter by category">${catOptions}</select>
    <span class="spacer"></span>
    <button type="button" class="btn ghost" data-action="export-csv">Export CSV</button>
    <label class="btn ghost" for="csv-file" style="cursor:pointer">Import CSV</label>
    <input type="file" id="csv-file" accept=".csv,text/csv" hidden>
  </div>
  <p class="muted">In <strong class="num">${money(totals.income)}</strong> · Out <strong class="num">${money(totals.spending)}</strong> · Put aside <strong class="num">${money(totals.saved)}</strong> · Left <strong class="num">${money(totals.leftover)}</strong> · Showing ${rows.length} of ${all.length} entries</p>
  <section class="card flush"><table><thead><tr><th>Date</th><th>Description</th><th class="hide-phone">Category</th><th class="amount">Amount</th><th></th></tr></thead><tbody>${body}</tbody></table></section>
  <p class="muted">CSV import expects the same columns as export: date, description, category, amount (spending negative).</p>`;
}

// ---------------- Budgets ----------------

export function budgetsView(state, monthKey) {
  const spend = categorySpend(state, monthKey);
  const rows = expenseCats.map((c) => {
    const spent = spend.get(c.id) ?? 0;
    const limit = state.budgets[c.id] ?? 0;
    const st = budgetStatus(spent, limit);
    const left = limit - spent;
    return `<div class="budget-row">
      <div class="budget-head"><span><strong>${esc(c.name)}</strong> <span class="pill ${st.cls === 'over' ? 'over' : st.cls === 'warn' ? 'due' : 'ok'}">${st.word}</span></span><span class="num">${money(spent)} of ${money(limit)}</span></div>
      <div class="bar"><i class="${st.cls}" style="width:${Math.min(100, st.pct).toFixed(1)}%"></i></div>
      <div class="budget-edit"><span class="muted">${left >= 0 ? money(left) + ' left' : money(-left) + ' over'} · ${st.pct.toFixed(0)}% used</span><span style="flex:1"></span><label class="muted" for="lim-${c.id}">Monthly limit $</label><input type="number" id="lim-${c.id}" min="0" step="10" value="${limit}"><button type="button" class="btn small" data-action="save-limit" data-id="${c.id}">Save</button></div>
    </div>`;
  }).join('');
  const totalLimit = expenseCats.reduce((s, c) => s + (state.budgets[c.id] ?? 0), 0);
  const totals = monthTotals(state, monthKey);
  return `
  <h1>Budgets — ${monthName(monthKey)}</h1>
  <p class="lede">A monthly limit for each spending category. Bars turn amber at 85% and red when a category goes over. Change a limit and save — it applies to every month.</p>
  <div class="insight">Limits add up to <strong>${money(totalLimit)}</strong> against <strong>${money(totals.income)}</strong> of income this month, leaving <strong>${money(totals.income - totalLimit)}</strong> of headroom before saving.</div>
  <section class="card">${rows}</section>`;
}

// ---------------- Bills ----------------

export function billsView(state, todayIso) {
  const sorted = state.bills
    .map((b) => ({ bill: b, due: nextDue(b, todayIso) }))
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  const body = sorted.length
    ? sorted.map(({ bill, due }) => {
        const days = daysUntil(due, todayIso);
        const when = days < 0 ? `${-days} day${-days === 1 ? '' : 's'} overdue` : days === 0 ? 'due today' : `in ${days} day${days === 1 ? '' : 's'}`;
        const pill = days < 0 ? '<span class="pill over">overdue</span>' : days <= 7 ? '<span class="pill due">due soon</span>' : '<span class="pill">scheduled</span>';
        const cat = catById.get(bill.cat);
        return `<tr><td><strong>${esc(bill.name)}</strong><br><span class="muted">${esc(cat ? cat.name : bill.cat)} · ${esc(bill.every)}${bill.autopay ? ' · autopay' : ''}</span></td><td>${prettyDate(due)}<br><span class="muted">${when}</span></td><td>${pill}</td><td class="amount">${money(bill.amount)}</td><td style="white-space:nowrap"><button type="button" class="btn small" data-action="pay-bill" data-id="${bill.id}">Mark paid</button> <button type="button" class="btn small ghost" data-action="edit-bill" data-id="${bill.id}">Edit</button> <button type="button" class="btn small danger" data-action="delete-bill" data-id="${bill.id}">Delete</button></td></tr>`;
      }).join('')
    : '<tr><td colspan="5" class="empty">No bills yet. Add the first one so nothing sneaks up on the household.</td></tr>';
  const monthlyTotal = state.bills.reduce((s, b) => s + (b.every === 'quarterly' ? b.amount / 3 : b.every === 'yearly' ? b.amount / 12 : b.amount), 0);
  return `
  <h1>Bills &amp; regular payments</h1>
  <p class="lede">Rent, utilities, insurance and subscriptions with their next due dates worked out for you. “Mark paid” records the payment in Activity and rolls the bill to its next cycle.</p>
  <div class="toolbar"><button type="button" class="btn copper" data-action="add-bill">+ Add bill</button><span class="spacer"></span><span class="muted">About <strong class="num">${money(monthlyTotal)}</strong> a month across ${state.bills.length} bills</span></div>
  <section class="card flush"><table><thead><tr><th>Bill</th><th>Next due</th><th>Status</th><th class="amount">Amount</th><th></th></tr></thead><tbody>${body}</tbody></table></section>`;
}

// ---------------- Goals ----------------

export function goalsView(state, monthKey) {
  const cards = state.goals.length
    ? state.goals.map((g) => {
        const pace = goalPacing(g, monthKey);
        return `<article class="card goal-card"><h3>${esc(g.name)}</h3><div class="goal-fig">${money(g.saved)} <span class="muted" style="font-size:.9rem">of ${money(g.target)}</span></div><div class="bar" style="margin:.5rem 0"><i class="copper" style="width:${Math.min(100, pace.pct).toFixed(1)}%"></i></div><p class="muted">${pace.pct.toFixed(0)}% there · ${money(pace.remaining)} to go<br>Save <strong>${money(pace.perMonth)}/month</strong> to reach it by ${monthName(g.deadline)} (${pace.months} months)</p><div class="toolbar" style="margin-bottom:0"><button type="button" class="btn small" data-action="contribute" data-id="${g.id}">Add money</button><button type="button" class="btn small ghost" data-action="edit-goal" data-id="${g.id}">Edit</button><button type="button" class="btn small danger" data-action="delete-goal" data-id="${g.id}">Delete</button></div></article>`;
      }).join('')
    : '<p class="empty">No goals yet. Add the first thing the household is saving towards.</p>';
  const totalSaved = state.goals.reduce((s, g) => s + g.saved, 0);
  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);
  return `
  <h1>Savings goals</h1>
  <p class="lede">What the household is putting money aside for, and the monthly amount that gets each goal there on time.</p>
  <div class="toolbar"><button type="button" class="btn copper" data-action="add-goal">+ Add goal</button><span class="spacer"></span><span class="muted"><strong class="num">${money(totalSaved)}</strong> saved of <strong class="num">${money(totalTarget)}</strong> across ${state.goals.length} goals</span></div>
  <div class="goal-grid">${cards}</div>`;
}

// ---------------- 50/30/20 plan ----------------

export function planView(state, monthKey) {
  const totals = monthTotals(state, monthKey);
  const buckets = bucketTotals(state, monthKey);
  const income = Math.max(1, totals.income);
  const actual = {
    needs: (buckets.needs / income) * 100,
    wants: (buckets.wants / income) * 100,
    savings: (buckets.savings / income) * 100,
  };
  const target = state.plan;
  const unassigned = Math.max(0, 100 - actual.needs - actual.wants - actual.savings);
  const seg = (pct, color, label) => pct > 0.5 ? `<div style="width:${pct.toFixed(1)}%;background:${color}">${label} ${pct.toFixed(0)}%</div>` : '';
  const verdictFor = (key, label, goodWhenUnder) => {
    const diff = actual[key] - target[key];
    const dollars = Math.abs((diff / 100) * totals.income);
    if (Math.abs(diff) < 3) return `<div class="verdict good"><strong>${label}:</strong> right on target at ${actual[key].toFixed(0)}% (aim ${target[key]}%).</div>`;
    if (goodWhenUnder && diff > 0) return `<div class="verdict warn"><strong>${label}:</strong> ${actual[key].toFixed(0)}% vs a ${target[key]}% aim — about ${money(dollars)} a month over. Look for the biggest ${label.toLowerCase()} item to trim first.</div>`;
    if (goodWhenUnder) return `<div class="verdict good"><strong>${label}:</strong> ${actual[key].toFixed(0)}% vs a ${target[key]}% aim — comfortably under by about ${money(dollars)}.</div>`;
    if (diff < 0) return `<div class="verdict bad"><strong>${label}:</strong> ${actual[key].toFixed(0)}% vs a ${target[key]}% aim — about ${money(dollars)} a month short. Move money on payday, before spending starts.</div>`;
    return `<div class="verdict good"><strong>${label}:</strong> ${actual[key].toFixed(0)}% vs a ${target[key]}% aim — ahead by about ${money(dollars)}. Well done.</div>`;
  };
  return `
  <h1>The 50/30/20 plan — ${monthName(monthKey)}</h1>
  <p class="lede">A simple rule of thumb for take-home pay: about 50% for needs (housing, groceries, bills), 30% for wants (eating out, fun, subscriptions) and 20% for savings. Drag the targets to fit your household — they always add up to 100%.</p>
  <section class="card"><h2>Your month, split three ways</h2>
  <div class="splitbar">${seg(actual.needs, '#1a4a42', 'Needs')}${seg(actual.wants, '#b5651d', 'Wants')}${seg(actual.savings, '#2e7d5b', 'Savings')}${seg(unassigned, '#cdbfa3', 'Unassigned')}</div>
  <p class="muted">Needs ${money(buckets.needs)} · Wants ${money(buckets.wants)} · Savings ${money(buckets.savings)} · Unassigned ${money(totals.leftover)} of ${money(totals.income)} income.</p>
  ${verdictFor('needs', 'Needs', true)}${verdictFor('wants', 'Wants', true)}${verdictFor('savings', 'Savings', false)}
  </section>
  <section class="card" style="margin-top:1rem"><h2>Adjust your targets</h2>
  <label class="field">Needs target — <span id="plan-needs-val">${target.needs}%</span><input type="range" id="plan-needs" min="20" max="80" step="1" value="${target.needs}"></label>
  <label class="field">Wants target — <span id="plan-wants-val">${target.wants}%</span><input type="range" id="plan-wants" min="5" max="60" step="1" value="${target.wants}"></label>
  <label class="field">Savings target — <span id="plan-savings-val">${target.savings}%</span><input type="range" id="plan-savings" min="0" max="60" step="1" value="${target.savings}"></label>
  <p class="muted">Total: <strong id="plan-total">${target.needs + target.wants + target.savings}%</strong> — moving one slider rebalances the others so the total stays at 100%.</p>
  <button type="button" class="btn" data-action="save-plan">Save targets</button> <button type="button" class="btn ghost" data-action="reset-plan">Back to 50/30/20</button>
  </section>
  <section class="card" style="margin-top:1rem"><h2>How categories map</h2><p class="muted">Needs: Housing, Groceries, Utilities &amp; phone, Transport, Health, Kids &amp; school. Wants: Eating out, Fun &amp; days out, Subscriptions, Home &amp; garden. Savings: Savings &amp; investments. Change a transaction’s category in Activity and this split follows.</p></section>`;
}
