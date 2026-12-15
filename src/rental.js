// ===== Property Rental page =====
// Runs after engine.js, writeoff.js and items/*.js. Edits the Tax Check page's "I rent out a property"
// option (sv.inv_rental) in shared browser storage: the detail lives on each row in `d`, and the row's
// own fields (rent, pct, exp, repUnit, repShared, cca) are kept as the totals the Tax Check page uses.
{
const KEY = TY.key(TY.active());
const WHOLE = [["mort", "Mortgage interest (not the principal)"], ["ptax", "Property tax"], ["ins", "Home insurance"], ["util", "Utilities you pay (heat, hydro, water)"], ["condo", "Condo fees"], ["otherW", "Other costs for the whole property"]];
const ONLY = [["repUnit", "Repairs and maintenance in the rented unit"], ["ads", "Advertising and finding tenants"], ["mgmt", "Property management fees"], ["legal", "Legal and accounting for the rental"], ["otherO", "Other rental-only costs (supplies, travel to the property)"]];
const RENTAL = ITEMS.find(d => d.id === "inv_rental");
const rowDefaults = () => Object.fromEntries(RENTAL.rows.fields.map(f => [f.k, f.def]));

const $ = id => document.getElementById(id);
const fm = n => (n < 0 ? "-" : "") + "$" + Math.round(Math.abs(n)).toLocaleString("en-CA");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n0 = v => { const x = parseFloat(String(v).replace(/[^\d.\-]/g, "")); return isFinite(x) && x > 0 ? x : 0; };
const sum = (d, list) => list.reduce((s, [k]) => s + n0(d[k]), 0);

function readMain() { try { const o = JSON.parse(localStorage.getItem(KEY) || "null"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
function writeMain(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } }

let M = readMain();
function rental() {
  M.sv = M.sv || {};
  let r = M.sv.inv_rental;
  if (!r || typeof r !== "object") r = M.sv.inv_rental = { on: false, v: { rows: [rowDefaults()] } };
  if (!r.v) r.v = { rows: [rowDefaults()] };
  if (!Array.isArray(r.v.rows) || !r.v.rows.length) r.v.rows = [rowDefaults()];
  r.v.rows.forEach((row, i) => syncDetail(row, i));
  return r;
}
// Build or repair a row's detail so it adds up to the totals the Tax Check page may have changed
function syncDetail(row, i) {
  Object.assign(row, Object.assign(rowDefaults(), row));
  if (!row.d || typeof row.d !== "object") {
    row.d = { name: i ? "Property " + (i + 1) : "Rental property", otherW: n0(row.exp), repUnit: n0(row.repUnit), repShared: n0(row.repShared),
      own: false, price: 0, land: 40, closing: 0, year: 2023, before: 0, appl: 0, applNew: false,
      mode: n0(row.cca) ? "custom" : "none", ccaAmt: n0(row.cca) };
  }
  const d = row.d;
  const w = sum(d, WHOLE); if (Math.abs(w - n0(row.exp)) > .5) d.otherW = Math.max(0, n0(d.otherW) + n0(row.exp) - w);
  const o = sum(d, ONLY); if (Math.abs(o - n0(row.repUnit)) > .5) d.otherO = Math.max(0, n0(d.otherO) + n0(row.repUnit) - o);
  d.repShared = n0(row.repShared);
  if (d.mode !== "max" && Math.abs(n0(row.cca) - (d.mode === "none" ? 0 : n0(d.ccaAmt))) > .5) { d.mode = n0(row.cca) ? "custom" : "none"; d.ccaAmt = n0(row.cca); }
}
// Largest CCA this year for one property (rented share of the building, plus appliances and furniture)
function ccaMax(row) {
  const d = row.d, share = Math.min(100, n0(row.pct)) / 100, landPart = Math.min(100, n0(d.land)) / 100;
  const building = Math.max(0, (n0(d.price) + n0(d.closing)) * (1 - landPart) * share - n0(d.before));
  const bRate = +d.year === 2026 ? .06 : .04;   // Class 1: 4%; 1.5x in the year bought (Accelerated Investment Incentive)
  const aRate = d.applNew ? .30 : .20;           // Class 8: 20%; 30% the first year
  return { building, b: building * bRate, a: n0(d.appl) * aRate, bRate };
}
function totals(row) {
  const d = row.d, share = Math.min(100, n0(row.pct)) / 100, mx = ccaMax(row), max = mx.b + mx.a;
  row.rent = n0(row.rent); row.pct = Math.min(100, n0(row.pct));
  row.exp = sum(d, WHOLE); row.repUnit = sum(d, ONLY); row.repShared = n0(d.repShared);
  row.cca = d.mode === "max" ? Math.round(max) : d.mode === "custom" ? Math.min(n0(d.ccaAmt), Math.round(max)) : 0;
  const expenses = row.exp * share + row.repUnit + row.repShared * share;
  return { share, expenses, before: row.rent - expenses, max, mx };
}

// Tax Check list of active options, as that page builds it
function fill(d, v) {
  const out = {};
  for (const f of d.fields || []) out[f.k] = f.def;
  Object.assign(out, v || {});
  if (d.rows) { const rd = Object.fromEntries(d.rows.fields.map(f => [f.k, f.def])); out.rows = (Array.isArray(out.rows) && out.rows.length ? out.rows : [{}]).map(r => Object.assign({}, rd, r)); }
  return out;
}
function mainList(withRental) {
  const sv = M.sv || {}, list = [];
  for (const d of ITEMS) {
    if (d.kind === "auto") { list.push({ def: d, v: {} }); continue; }
    if (d.kind !== "calc" && d.kind !== "tip") continue;
    const s = sv[d.id], on = d.id === "inv_rental" ? withRental : !!(s && s.on);
    if (on) list.push({ def: d, v: fill(d, s && s.v) });
  }
  return list;
}
function employment() {
  const jobs = [{ id: "j1", pay: 50000, on: true }, { id: "j2", pay: 50000, on: true }, { id: "j3", pay: 50000, on: true }];
  if (Array.isArray(M.jobs)) M.jobs.forEach(s => { const j = jobs.find(x => x.id === s.id); if (j) { j.pay = n0(s.pay); j.on = !!s.on; } });
  return jobs.filter(j => j.on).reduce((s, j) => s + j.pay, 0);
}

function field(i, k, label, val, type) {
  const id = `p${i}-${k}`;
  if (type === "bool") return `<label class="cb" for="${id}"><input type="checkbox" id="${id}" data-i="${i}" data-k="${k}" ${val ? "checked" : ""}>${esc(label)}</label>`;
  if (type === "mode") return `<label for="${id}">${esc(label)}<select id="${id}" data-i="${i}" data-k="${k}">${[["none", "None (keep it simple)"], ["max", "The maximum"], ["custom", "An amount I choose"]].map(([v, t]) => `<option value="${v}" ${v === val ? "selected" : ""}>${t}</option>`).join("")}</select></label>`;
  return `<label for="${id}">${esc(label)}<input type="number" min="0" step="${type === "pct" || type === "year" ? 1 : 100}" id="${id}" data-i="${i}" data-k="${k}" value="${Math.round(n0(val) * 100) / 100 || (type === "year" ? 2023 : 0)}"></label>`;
}

function render() {
  const r = rental(), rows = r.v.rows;
  let rent = 0, exp = 0, before = 0, wanted = 0;
  const cards = rows.map((row, i) => {
    const t = totals(row), d = row.d;
    rent += row.rent; exp += t.expenses; before += t.before; wanted += row.cca;
    const warn = d.own && row.cca > 0 ? `<p class="warn">This is part of the home you live in. Claiming CCA here can cost the rented part its tax-free status (principal residence) when you sell, and the CCA is added back to your income then. Many people claim none.</p>` : "";
    return `<article class="prop">
      <div class="prop-h"><input type="text" id="p${i}-name" data-i="${i}" data-k="name" value="${esc(d.name)}" aria-label="Property name">${rows.length > 1 ? `<button class="rm" type="button" data-rm="${i}">Remove</button>` : ""}</div>
      <div class="grp"><div class="flds">
        ${field(i, "rent", "Rent received in 2026", row.rent)}
        ${field(i, "pct", "Share of the property that's rented (%)", row.pct, "pct")}
        ${field(i, "own", "It's part of the home I live in", d.own, "bool")}
      </div></div>
      <div class="grp"><h3>Whole property <small>× ${Math.round(t.share * 100)}% rented share</small></h3><div class="flds">${WHOLE.map(([k, l]) => field(i, k, l, d[k])).join("")}
        ${field(i, "repShared", "Shared repairs: roof, furnace, plumbing, common areas", d.repShared)}</div></div>
      <div class="grp"><h3>Rental only <small>counted in full</small></h3><div class="flds">${ONLY.map(([k, l]) => field(i, k, l, d[k])).join("")}</div></div>
      <div class="grp"><h3>Depreciation (CCA) <small>optional; can't create a loss</small></h3><div class="flds">
        ${field(i, "price", "Purchase price", d.price)}
        ${field(i, "land", "Land share of the price (%)", d.land, "pct")}
        ${field(i, "closing", "Closing costs (land transfer tax, legal)", d.closing)}
        ${field(i, "year", "Year bought", d.year, "year")}
        ${field(i, "before", "CCA claimed in past years (rented part)", d.before)}
        ${field(i, "appl", "Appliances and furniture for the rental (cost, or balance left)", d.appl)}
        ${field(i, "applNew", "Appliances or furniture bought in 2026", d.applNew, "bool")}
        ${field(i, "mode", "CCA to claim", d.mode, "mode")}
        ${d.mode === "custom" ? field(i, "ccaAmt", "CCA amount", d.ccaAmt) : ""}
      </div></div>
      ${warn}
      <div class="res">
        <div><span>Expenses deducted</span><b>${fm(t.expenses)}</b></div>
        <div><span>Net before CCA</span><b>${fm(t.before)}</b></div>
        <div><span>Most CCA this year</span><b>${fm(t.max)}</b></div>
        <div><span>CCA you chose</span><b>${fm(row.cca)}</b></div>
      </div>
      <p class="note">Building balance for CCA: ${fm(t.mx.building)} at ${Math.round(t.mx.bRate * 100)}%${t.mx.a ? `, appliances and furniture ${fm(t.mx.a)}` : ""}.</p>
    </article>`;
  });
  $("props").innerHTML = cards.join("");
  $("addProp").hidden = rows.length >= RENTAL.rows.max;

  const cca = Math.min(wanted, Math.max(0, before)), net = before - cca;
  $("kRent").textContent = fm(rent);
  $("kRentH").textContent = rows.length + " propert" + (rows.length === 1 ? "y" : "ies");
  $("kExp").textContent = fm(exp + cca);
  $("kExpH").textContent = cca ? `${fm(exp)} expenses + ${fm(cca)} CCA` : wanted ? "CCA can't add to a loss, so none is used" : "No CCA claimed";
  $("kNet").textContent = fm(net);
  $("kNetH").textContent = net < 0 ? "A loss: it lowers your other income" : "Added to your income";

  // Tax effect, from the Tax Check page's calculation
  const emp = employment(), withR = compute(emp, mainList(true)), without = compute(emp, mainList(false));
  const effect = withR.net - without.net, saves = compute(emp, mainList(true), "inv_rental").net - withR.net;
  $("kTaxBox").className = "kpi " + (effect > 0.5 ? "bad" : effect < -0.5 ? "good" : "");
  $("kTaxL").textContent = effect > 0.5 ? "Tax on your rental profit" : effect < -0.5 ? "Tax saved by your rental" : "Tax effect of your rental";
  $("kTax").textContent = fm(Math.abs(effect));
  $("kTaxH").textContent = `Expenses and CCA save you ${fm(saves)}`;
  $("incl").checked = !!r.on;
  $("linkNote").textContent = r.on
    ? `These figures are in your Tax Check totals now (Investing → "I rent out a property"). Switch off to leave them out.`
    : `Not in your Tax Check totals yet. The tax figures above show what including them would do.`;
  $("link").className = "link" + (r.on ? "" : " off");
}

function save() { writeMain(M); }
const props = $("props");
props.addEventListener("change", e => {
  const t = e.target, i = +t.dataset.i, k = t.dataset.k; if (!k) return;
  const row = rental().v.rows[i]; if (!row) return;
  if (k === "rent" || k === "pct") row[k] = n0(t.value);
  else if (t.type === "checkbox") row.d[k] = t.checked;
  else if (k === "mode") row.d.mode = t.value;
  else if (k === "name") row.d.name = t.value.slice(0, 60);
  else row.d[k] = k === "year" ? Math.round(n0(t.value)) : n0(t.value);
  totals(row); save(); render();
  const f = $(t.id); if (f && t.type !== "checkbox" && t.tagName !== "SELECT") f.focus({ preventScroll: true });
});
props.addEventListener("click", e => {
  const b = e.target.closest("[data-rm]"); if (!b) return;
  rental().v.rows.splice(+b.dataset.rm, 1); save(); render();
});
$("addProp").addEventListener("click", () => {
  const rows = rental().v.rows, row = Object.assign(rowDefaults(), { rent: 0, exp: 0, pct: 100 });
  rows.push(row); syncDetail(row, rows.length - 1); row.d.otherW = 0; totals(row); save(); render();
});
$("incl").addEventListener("change", e => { rental().on = e.target.checked; save(); render(); });
// The Tax Check page open in another tab: pick up its changes
window.addEventListener("storage", e => { if (e.newValue === e.oldValue) return; if (e.key === KEY) { M = readMain(); render(); } });

rental(); M.sv.inv_rental.v.rows.forEach(totals);
render();
$("ptYr").textContent = TY.active();
document.title += " " + TY.active();
}
