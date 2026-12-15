// ===== Dashboard UI =====
ITEMS.push({
  id: "auto_cpp_ei", cat: "work", kind: "auto",
  q: "CPP and EI overpaid across your jobs", name: "Refunded automatically when you file", lines: "L44800 · L45000",
  hint: "Each employer takes a full year of CPP, CPP2 and EI as if it were your only job. With more than one job you overpay, and the extra comes back on your return.",
  tags: "cpp ei cpp2 overpayment multiple employers refund",
  val: (R, S, D) => ({ n: D.refund, t: D.refund ? fmt(D.refund) + " back" : "$0 with one job" })
});

const CAT_LABEL = { on: "On", fav: "Favorites", direct: "Direct Tax Savings", family: "Family", savings: "Savings", work: "Work", health: "Health", home: "Home", learning: "School", giving: "Giving", investing: "Investing", ontario: "Ontario", other: "Other", ended: "Ended" };
const CAT_NOTE = {
  on: "Everything you've switched on, biggest saving first.",
  fav: "Options you've starred, whether they're on or off.",
  direct: "Everything that lowers your taxable income, gives you a tax credit, or cuts your balance owing. Each one also stays in its own tab.",
  family: "Start here. Switch on whatever describes your household; children, a spouse and dependants also feed benefits in other tabs.",
  ontario: "Ontario-only credits and programs. The ones at the bottom are applied for you automatically.",
  ended: "These no longer exist for 2026. They're listed so you don't go looking for them.",
  other: "Special situations. The top-up credit at the bottom is applied automatically."
};
const BY = Object.fromEntries(ITEMS.map(d => [d.id, d]));

// Direct Tax Savings: an overlap tab. An option qualifies when switching it on changes a deduction,
// tax credit or refundable credit (not just benefits). Found by running each option; a few that are
// $0 in these test cases are listed by hand, and benefit-only automatic rows are left out.
const DIRECT = (() => {
  const keys = ["ded", "dedTI", "capLoss", "fed", "on", "fedMed", "onMed", "fedMedOther", "onMedOther", "gifts", "giftsFull", "fedPol", "fedCr", "onCr", "onCrPost", "fedRef", "onRef", "redDeps"];
  const set = new Set(["auto_on_reduction", "auto_lift", "auto_topup", "auto_cpp_ei", "auto_cwb", "rmes", "seniors_care_home", "inv_rental", "inv_collectibles", "inv_debt_swap", "side_business_family_wage", "auto_writeoff_plan"]);
  const defs = d => { const v = {}; for (const f of d.fields || []) v[f.k] = f.def; if (d.rows) v.rows = [Object.fromEntries(d.rows.fields.map(f => [f.k, f.def]))]; return v; };
  const autos = ITEMS.filter(d => d.kind === "auto").map(d => ({ def: d, v: {} }));
  const ctxs = [[], ["spouse", "children", "pension_income"]];
  for (const d of ITEMS) {
    if (d.kind !== "calc" || set.has(d.id)) continue;
    test: for (const ex of ctxs) for (const emp of [292500, 90000]) {
      const list = [...autos, ...ex.filter(id => id !== d.id && BY[id]).map(id => ({ def: BY[id], v: defs(BY[id]) })), { def: d, v: defs(d) }];
      try {
        const a = compute(emp, list, null).C, b = compute(emp, list, d.id).C;
        if (keys.some(k => Math.abs((a[k] || 0) - (b[k] || 0)) > 1e-9)) { set.add(d.id); break test; }
      } catch (e) { /* an option that can't run in this test case is checked in the next one */ }
    }
  }
  return set;
})();
const CAT_ORDER = ["family", "savings", "work", "health", "home", "learning", "giving", "investing", "ontario", "other"];
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const pct = n => (n * 100).toFixed(1) + "%";
let YR = TY.active();
let KEY = TY.key(YR);

const S = { jobs: [], sv: {}, fav: {}, room: {}, tab: "family", q: "" };
// Load one year's memory into S (favorites are shared and loaded separately)
function loadYear() {
  S.jobs = [
    { id: "j1", name: "Job 1", pay: 50000, on: true },
    { id: "j2", name: "Job 2", pay: 50000, on: true },
    { id: "j3", name: "Job 3", pay: 50000, on: true }
  ];
  S.sv = {}; S.room = { rrsp: 25382, tfsa: 31362.74 };
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || "null");
    if (o) {
      (o.jobs || []).forEach(s => { const j = S.jobs.find(x => x.id === s.id); if (j) { j.pay = num(s.pay); j.on = !!s.on; } });
      if (o.sv && typeof o.sv === "object") S.sv = o.sv;
      if (o.fav && typeof o.fav === "object" && !TY.fav()) S.fav = o.fav;   // older saves kept favorites per year
      if (o.room && typeof o.room === "object") Object.assign(S.room, o.room);
      // one-time fixes from earlier versions
      if (!o.mig2 && S.sv.inv_debt_swap && S.sv.inv_debt_swap.v && num(S.sv.inv_debt_swap.v.paid) === 5000) S.sv.inv_debt_swap.v.paid = null;
      if (!o.mig1 && S.sv.rrsp && S.sv.rrsp.v && num(S.sv.rrsp.v.limit) === 33810) S.sv.rrsp.v.limit = 25382;
      if (o.tab && CAT_LABEL[o.tab]) S.tab = o.tab;
    }
  } catch (e) { /* storage unavailable: start fresh */ }
}
loadYear();
{ const f = TY.fav(); if (f) S.fav = f; else TY.saveFav(S.fav); }   // favorites are shared by every year
function save() { TY.saveFav(S.fav); try { localStorage.setItem(KEY, JSON.stringify({ jobs: S.jobs.map(({ id, pay, on }) => ({ id, pay, on })), sv: S.sv, room: S.room, mig1: 1, mig2: 1, tab: S.tab })); } catch (e) { } }

const rowDefaults = d => Object.fromEntries(d.rows.fields.map(f => [f.k, f.def]));
function defaultsOf(d) {
  const v = {};
  for (const f of d.fields || []) v[f.k] = f.def;
  if (d.rows) v.rows = [rowDefaults(d)];
  return v;
}
function st(id) {
  const d = BY[id];
  let s = S.sv[id];
  if (!s || typeof s !== "object") s = S.sv[id] = { on: false, v: defaultsOf(d) };
  if (!s.v) s.v = defaultsOf(d);
  for (const f of d.fields || []) if (!(f.k in s.v)) s.v[f.k] = f.def;
  if (d.rows) {
    if (!Array.isArray(s.v.rows) || !s.v.rows.length) s.v.rows = [rowDefaults(d)];
    for (const r of s.v.rows) for (const f of d.rows.fields) if (!(f.k in r)) r[f.k] = f.def;
  }
  return s;
}
const isOn = d => d.kind === "auto" || ((d.kind === "calc" || d.kind === "tip") && S.sv[d.id] && S.sv[d.id].on);

// ---------- calculation ----------
const now = new Date();
let ytd = 0, monthsLeft = 1;
function yearDates() {
  const y0 = new Date(YR, 0, 1), y1 = new Date(YR + 1, 0, 1), dueDate = new Date(YR + 1, 3, 30);
  ytd = Math.min(1, Math.max(0, (now - y0) / (y1 - y0)));
  monthsLeft = Math.max(1, Math.ceil((dueDate - now) / (30.44 * 864e5)));
}
yearDates();
let L = null;

function calc() {
  const act = S.jobs.filter(j => j.on && j.pay > 0);
  const emp = act.reduce((s, j) => s + j.pay, 0);
  const wh = {};
  let withheld = 0, paid = 0;
  for (const j of S.jobs) {
    const t = simpleTax(j.pay), c = contrib(j.pay).total;
    wh[j.id] = { t, c };
    if (j.on && j.pay > 0) { withheld += t; paid += c; }
  }
  const req = contrib(emp).total, refund = pos(paid - req);
  const list = ITEMS.filter(isOn).map(d => ({ def: d, v: d.kind === "auto" ? {} : st(d.id).v }));
  const R = compute(emp, list, null);
  const base = compute(emp, list, id => BY[id].kind !== "auto");
  const saves = {};
  for (const a of list) {
    const d = a.def;
    if (d.kind === "calc" || (d.kind === "tip" && (d.ded || d.cr)) || (d.kind === "auto" && d.post)) saves[d.id] = compute(emp, list, d.id).net - R.net;
  }
  const up = compute(emp + 100, list, null);
  L = { act, emp, wh, withheld, paid, req, refund, R, base, saves, marg: (up.net - R.net) / 100, list };
}

// ---------- jobs ----------
function renderJobs() {
  $("jobs").innerHTML = S.jobs.map(j => `
    <div class="job ${j.on ? "on" : ""}" id="card-${j.id}">
      <span class="name">${j.name}</span>
      <label class="sw" title="Include ${j.name}"><input type="checkbox" id="on-${j.id}" ${j.on ? "checked" : ""} aria-label="Include ${j.name}"><span></span></label>
      <label class="sal" for="pay-${j.id}">$<input id="pay-${j.id}" inputmode="numeric" value="${j.pay.toLocaleString("en-CA")}" aria-label="${j.name} salary"></label>
      <span></span>
      <span class="wh" id="wh-${j.id}"></span>
    </div>`).join("") + `
    <div class="total" aria-live="polite">
      <div class="top"><span class="lbl">Taxable income</span><span class="line">L26000</span></div>
      <span class="v num" id="tInc"></span>
      <span class="d" id="tIncD"></span>
    </div>`;
  for (const j of S.jobs) {
    $("on-" + j.id).addEventListener("change", e => { j.on = e.target.checked; $("card-" + j.id).classList.toggle("on", j.on); refresh(); });
    const inp = $("pay-" + j.id);
    inp.addEventListener("input", () => { j.pay = Math.max(0, +inp.value.replace(/[^\d.]/g, "") || 0); refresh(); });
    inp.addEventListener("blur", () => { inp.value = j.pay.toLocaleString("en-CA"); });
  }
}

// ---------- dashboard ----------
function renderDash() {
  const { act, emp, wh, withheld, req, refund, R, base } = L;
  for (const j of S.jobs) $("wh-" + j.id).textContent = `Withholds ≈ ${fmt(wh[j.id].t)} tax + ${fmt(wh[j.id].c)} CPP/EI`;
  $("tInc").textContent = fmt(R.ti);
  $("tIncD").textContent = `${fmt(R.totalInc)} total income − ${fmt(pos(R.totalInc - R.ti))} deductions · ${act.length} of ${S.jobs.length} jobs on`;

  const tax = R.total, ref = R.ref, ben = R.ben;
  const gap = tax - withheld, due = gap - refund - ref;
  const taxSave = base.total - tax, sit = base.net - R.net;
  $("kWith").textContent = fmt(withheld);
  $("kWithD").textContent = `≈ ${fmt(withheld * ytd)} taken off your pay so far`;
  $("kOwe").textContent = fmt(tax);
  $("kOweD").innerHTML = `Federal ${fmt(R.fedTax)} · Ontario ${fmt(R.onTax)}` + (taxSave > 0.5 ? ` · <b>${fmt(taxSave)} less from your situation</b>` : "");
  $("kRef").textContent = fmt(refund + ref);
  $("kRefD").textContent = [refund > 0.5 ? `CPP/EI overpaid ${fmt(refund)}` : "", ref > 0.5 ? `refundable credits ${fmt(ref)}` : ""].filter(Boolean).join(" · ") || "No overpayment with one job";
  $("kRefBox").classList.toggle("ok", refund + ref > 0.5);
  const owing = due > 0.5;
  $("kDue").textContent = fmt(Math.abs(due));
  $("kDueL").textContent = owing ? `Balance due Apr 30, ${YR + 1}` : "Refund expected";
  $("kDueBox").className = "kpi " + (owing ? "due" : "ok");
  $("kDueD").textContent = act.length ? `${fmt(gap)} ${gap >= 0 ? "tax shortfall" : "over-withheld"} − ${fmt(refund + ref)} refunds` : "Switch a job on";

  const netTax = Math.max(0, tax - ref), cash = R.cash;
  const parts = [
    { k: "Tax withheld", v: Math.min(withheld, netTax), c: "var(--s1)", n: "Already off your paycheques" },
    { k: "Tax not yet withheld", v: pos(netTax - withheld), c: "var(--s2)", n: "Due with your return" },
    { k: "CPP + EI (required)", v: req, c: "var(--s3)", n: "What you actually owe once" },
    { k: "Take-home", v: pos(cash - netTax - req), c: "var(--s4)", n: `${fmt(pos(cash - netTax - req) / 12)} a month` }
  ];
  $("barTitle").textContent = `Where your ${fmt(cash)} goes`;
  $("bar").setAttribute("aria-label", parts.map(p => `${p.k} ${fmt(p.v)}`).join(", "));
  $("bar").innerHTML = cash > 0 ? parts.map((p, i) => p.v > 0 ? `<div class="seg" data-i="${i}" style="flex-grow:${p.v};background:${p.c}"></div>` : "").join("") : `<div class="seg" style="flex-grow:1;background:var(--line)"></div>`;
  $("legend").innerHTML = parts.map(p => `<div class="lg"><i style="background:${p.c}"></i><span>${p.k}</span><b>${fmt(p.v)}</b><small>${cash ? pct(p.v / cash) : "0%"} · ${p.n}</small></div>`).join("");
  $("bar").querySelectorAll(".seg[data-i]").forEach(s => {
    s.addEventListener("mouseenter", () => { const p = parts[+s.dataset.i]; const t = document.createElement("div"); t.className = "tip"; t.id = "tip"; t.textContent = `${p.k}: ${fmt(p.v)} (${pct(p.v / cash)})`; t.style.left = (s.offsetLeft + s.offsetWidth / 2) + "px"; $("bar").appendChild(t); });
    s.addEventListener("mouseleave", () => { const t = $("tip"); if (t) t.remove(); });
  });
  $("why").innerHTML = act.length > 1
    ? `<strong>Why you owe:</strong> each employer applies the basic personal amount, the low brackets and a full year of CPP/EI as if it were your only job. On your return they count once, against ${fmt(emp)} combined.`
    : act.length === 1 ? `<strong>One job on:</strong> that employer's withholding matches the tax on that job. Turn on a second job to see the gap appear.`
      : `<strong>No jobs on.</strong> Switch a job on above to see the numbers.`;

  renderRooms();
  if (typeof WO !== "undefined") {   // the page tab under the KPIs: what the planner's plan does here
    const n = WO.count(), s = L.saves.auto_writeoff_plan || 0;
    $("ptSub").textContent = n ? (s > 0.5 ? "saves " + fmt(s) : "needs a side business") : "";
  }
  {   // the Property Rental tab: properties and their tax effect here
    const r = S.sv.inv_rental, rows = r && r.on && r.v && Array.isArray(r.v.rows) ? r.v.rows.length : 0, s = L.saves.inv_rental || 0;
    $("ptRent").textContent = rows && s > 0.5 ? "saves " + fmt(s) : "";
  }
  const nOn = ITEMS.filter(d => (d.kind === "calc" || d.kind === "tip") && isOn(d)).length;
  const rows = [
    ["Your situation saves", nOn ? fmt(sit) : "Switch items on →", "hl"],
    ...(ben > 0.5 ? [[`Benefits paid Jul ${YR + 1} to Jun ${YR + 2}`, fmt(ben), "hl"]] : []),
    ["Effective income-tax rate", cash ? pct(tax / cash) : "0%"],
    ["Tax on your next $100 earned", pct(L.marg)],
    ["Set aside each month until Apr 30", owing ? fmt(due / monthsLeft) : "$0"],
    ["Extra tax per biweekly pay next year (TD1)", owing ? fmt(due / 26) : "$0"],
    ["Quarterly instalments", gap - ref > 3000 ? `<span class="pill warn">Likely from ${YR + 1}</span>` : `<span class="pill good">Not needed</span>`]
  ];
  $("facts").innerHTML = rows.map(([a, b, c]) => `<div class="fact ${c || ""}"><span>${a}</span><b>${b}</b></div>`).join("");
}

// ---------- RRSP / TFSA room ----------
// RRSP and TFSA room: editable, start at the CRA My Account figures (Jan 1, 2026), never reduced by entries
const cents = n => num(n).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function renderRooms() {
  for (const [id, k] of [["rrspRoom", "rrsp"], ["tfsaRoom", "tfsa"]]) { const el = $(id); if (document.activeElement !== el) el.value = cents(S.room[k]); }
  // What deducting the full room would save at today's income
  const room = num(S.room.rrsp);
  const hv = { ...defaultsOf(BY.rrsp), limit: room, own: room };
  const hl = L.list.filter(a => a.def.id !== "rrsp").concat([{ def: BY.rrsp, v: hv }]);
  const base = compute(L.emp, L.list.filter(a => a.def.id !== "rrsp"), null).net;
  $("rrspSave").innerHTML = `Contributing all of it by Mar 1, ${YR + 1} saves about <b>${fmt(base - compute(L.emp, hl, null).net)}</b> at your income.`;
}

// ---------- situation pane ----------
function badge(d) {
  if (d.kind === "ended") return `<span class="badge ended">Ended ${esc(d.ended)}</span>`;
  if (d.kind === "auto") {
    const r = d.val(L.R, L.saves[d.id] || 0, { refund: L.refund });
    return `<span class="badge ${r.n > 0.5 ? "save" : r.n < -0.5 ? "cost" : "zero"}">${esc(r.t)}</span>`;
  }
  if (!isOn(d)) return "";
  if (d.kind === "tip") return (L.saves[d.id] || 0) > 0.5 ? `<span class="badge save">Saves ${fmt(L.saves[d.id])}</span>` : `<span class="badge info">Strategy</span>`;
  const s = L.saves[d.id] || 0;
  return s > 0.5 ? `<span class="badge save">Saves ${fmt(s)}</span>` : s < -0.5 ? `<span class="badge cost">Costs ${fmt(-s)}</span>` : `<span class="badge zero">$0 now</span>`;
}
function fieldHTML(d, f, val, ri) {
  const id = `f-${d.id}-${ri == null ? "" : "r" + ri + "-"}${f.k}`;
  const data = `data-k="${f.k}"${ri == null ? "" : ` data-r="${ri}"`}`;
  if (f.type === "bool") return `<label class="f chk" data-fk="${f.k}"><input type="checkbox" id="${id}" ${data} ${val ? "checked" : ""}><span>${esc(f.label)}</span></label>`;
  let ctl;
  if (f.type === "select") ctl = `<select id="${id}" ${data}>${f.opts.map(([o, l]) => `<option value="${esc(o)}" ${o === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  else {
    const autoMode = f.auto && (f.readonly || val == null || val === "");
    const shown = f.type === "money" ? (autoMode ? Math.round(f.auto(ri == null ? st(d.id).v : st(d.id).v.rows[ri])).toLocaleString("en-CA") : num(val).toLocaleString("en-CA")) : String(val == null ? "" : val);
    ctl = `<input type="text" id="${id}" ${data} inputmode="${f.type === "int" ? "numeric" : "decimal"}" value="${esc(shown)}"${f.readonly ? " readonly" : ""}>`;
    if (f.type === "money") ctl = `<div class="money"><i>$</i>${ctl}</div>`;
  }
  const wide = f.label.length > 38 ? " wide" : "";
  const tag = f.auto ? ` <i class="auto-tag" data-autotag>${f.readonly || val == null || val === "" ? "calculated" : "your figure · clear to recalculate"}</i>` : "";
  return `<label class="f${wide}" data-fk="${f.k}" for="${id}"><span>${esc(f.label)}${f.type === "pct" ? " (%)" : ""}${tag}</span>${ctl}</label>`;
}
const showCat = () => !!S.q.trim() || S.tab === "on" || S.tab === "fav" || S.tab === "direct";
const starBtn = d => { const f = !!S.fav[d.id]; return `<button type="button" class="star" data-star aria-pressed="${f}" aria-label="${f ? "Remove from" : "Add to"} favorites" title="${f ? "Remove from" : "Add to"} favorites">${f ? "★" : "☆"}</button>`; };
function savedTag(d) {
  const s = S.sv[d.id];
  if (!s || s.on || (d.kind !== "calc" && d.kind !== "tip")) return "";
  const note = !!(s.note && s.note.trim());
  const entries = !!(s.v && JSON.stringify(s.v) !== JSON.stringify(defaultsOf(d)));
  if (!note && !entries) return "";
  return `<span class="has-note">${entries && note ? "Entries and note saved" : entries ? "Entries saved" : "Note saved"}</span>`;
}
function cardHTML(d, withCat) {
  const meta = `<div class="it-meta">${withCat ? `<span class="cat">${CAT_LABEL[d.cat]}</span>` : ""}<span>${esc(d.name)}</span>${d.lines ? `<span class="line">${esc(d.lines)}</span>` : ""}${savedTag(d)}</div>`;
  if (d.kind === "auto" || d.kind === "ended") {
    return `<div class="it ${d.kind}" data-id="${d.id}"><div class="it-top"><span class="it-q">${esc(d.q)}</span>${starBtn(d)}${badge(d)}</div>${meta}<p class="it-hint">${esc(d.hint)}</p><ul class="says" data-says></ul></div>`;
  }
  const s = st(d.id), on = !!s.on;
  let body = "";
  if (on) {
    const v = s.v;
    if (d.tip) body += `<p class="tiptext">${esc(d.tip)}</p>`;
    if (d.fields && d.fields.length) body += `<div class="fields">${d.fields.map(f => fieldHTML(d, f, v[f.k])).join("")}</div>`;
    if (d.rows) {
      const max = d.rows.max || 10;
      body += v.rows.map((r, i) => `<div class="rowbox"><div class="rh"><span>${esc(d.rows.label)} ${i + 1}</span>${v.rows.length > 1 ? `<button type="button" class="rm" data-rm="${i}" aria-label="Remove ${esc(d.rows.label)} ${i + 1}">Remove</button>` : ""}</div><div class="fields">${d.rows.fields.map(f => fieldHTML(d, f, r[f.k], i)).join("")}</div></div>`).join("");
      if (v.rows.length < max) body += `<button type="button" class="add" data-add>+ ${esc(d.rows.add || "Add another")}</button>`;
    }
    body += `<ul class="says" data-says></ul>`;
    body += `<label class="f note" for="note-${d.id}"><span>My notes</span><textarea id="note-${d.id}" data-note rows="2" placeholder="Receipts to find, questions for my accountant, where the numbers came from">${esc(s.note || "")}</textarea></label>`;
  }
  return `<div class="it ${on ? "on" : ""}" data-id="${d.id}">
    <div class="it-top"><label class="sw"><input type="checkbox" id="sw-${d.id}" data-sw ${on ? "checked" : ""}><span></span></label><label class="it-q" for="sw-${d.id}">${esc(d.q)}</label>${starBtn(d)}${badge(d)}</div>
    ${meta}<p class="it-hint">${esc(d.hint)}</p>${on ? `<div class="it-body">${body}</div>` : ""}</div>`;
}
function listItems() {
  const q = S.q.trim().toLowerCase();
  if (q) {
    const terms = q.split(/\s+/);
    return ITEMS.filter(d => { const h = [d.q, d.name, d.hint, d.tags, d.lines, d.tip, CAT_LABEL[d.cat], S.sv[d.id] && S.sv[d.id].note].join(" ").toLowerCase(); return terms.every(t => h.includes(t)); });
  }
  if (S.tab === "fav") return ITEMS.filter(d => S.fav[d.id]);
  if (S.tab === "direct") {
    const ds = ITEMS.filter(d => DIRECT.has(d.id));
    const byCat = c => ds.filter(d => d.cat === c && (d.kind === "calc" || d.kind === "tip"));
    return [...CAT_ORDER.flatMap(byCat), ...ds.filter(d => d.kind === "auto")];
  }
  if (S.tab === "on") return ITEMS.filter(d => (d.kind === "calc" || d.kind === "tip") && isOn(d)).sort((a, b) => (L.saves[b.id] || 0) - (L.saves[a.id] || 0));
  const inCat = ITEMS.filter(d => d.cat === S.tab);
  return [...inCat.filter(d => d.kind === "calc" || d.kind === "tip"), ...inCat.filter(d => d.kind === "auto"), ...inCat.filter(d => d.kind === "ended")];
}
function renderTabs() {
  const counts = {};
  let total = 0;
  for (const d of ITEMS) if ((d.kind === "calc" || d.kind === "tip") && isOn(d)) { counts[d.cat] = (counts[d.cat] || 0) + 1; total++; }
  counts.on = total;
  counts.fav = ITEMS.filter(d => S.fav[d.id]).length;
  counts.direct = ITEMS.filter(d => DIRECT.has(d.id) && (d.kind === "calc" || d.kind === "tip") && isOn(d)).length;
  const tabs = ["on", "fav", "direct", "family", "savings", "work", "health", "home", "learning", "giving", "investing", "ontario", "other", "ended"].filter(c => c === "on" || c === "fav" || c === "direct" || ITEMS.some(d => d.cat === c));
  $("svTabs").innerHTML = tabs.map(c => `<button type="button" class="tab" role="tab" data-tab="${c}" aria-selected="${!S.q && S.tab === c}">${CAT_LABEL[c]}${counts[c] ? `<span class="c">${counts[c]}</span>` : ""}</button>`).join("");
  const sit = L.base.net - L.R.net;
  $("svSum").innerHTML = total ? `${total} switched on · <b>saves ${fmt(sit)}</b>` : `${ITEMS.filter(d => d.kind !== "auto").length} credits, deductions, programs and strategies`;
}
function renderList() {
  const items = listItems();
  const q = S.q.trim();
  const note = q ? `${items.length} result${items.length === 1 ? "" : "s"} for “${esc(q)}”` : CAT_NOTE[S.tab] || "";
  const empty = S.tab === "fav" && !q ? `<p class="sv-note">No favorites yet. Tap the ☆ on any option to add it here.</p>`
    : S.tab === "on" && !q ? `<p class="sv-note">Nothing switched on yet. Start with Family, Savings or Work.</p>` : q ? `<p class="sv-note">Try a different word, like “rent”, “tuition” or “car”.</p>` : "";
  $("svList").innerHTML = (note ? `<p class="sv-note">${note}</p>` : "") + (items.length ? items.map(d => cardHTML(d, showCat())).join("") : empty);
  fillCards();
}
function fillCards() {
  for (const el of $("svList").querySelectorAll(".it[data-id]")) {
    const d = BY[el.dataset.id];
    const b = el.querySelector(".badge"), nb = badge(d);
    if (b) b.outerHTML = nb || ""; else if (nb) el.querySelector(".it-top").insertAdjacentHTML("beforeend", nb);
    const ul = el.querySelector("[data-says]");
    if (ul) { const says = (L.R.says[d.id] || []); ul.innerHTML = says.map(t => `<li>${esc(t)}</li>`).join(""); ul.hidden = !says.length; }
    if (isOn(d) && d.kind !== "auto") {
      const v = st(d.id).v;
      for (const f of d.fields || []) if (f.show) { const w = el.querySelector(`.it-body > .fields > [data-fk="${f.k}"]`); if (w) w.hidden = !f.show(v, L.R); }
      if (d.rows) el.querySelectorAll(".it-body > .rowbox").forEach((box, i) => {
        const r = v.rows[i]; if (!r) return;
        for (const f of d.rows.fields) if (f.show) { const w = box.querySelector(`[data-fk="${f.k}"]`); if (w) w.hidden = !f.show(r, L.R); }
      });
      for (const f of d.fields || []) if (f.auto) {   // keep calculated figures current as the inputs they use change
        const w = el.querySelector(`.it-body > .fields > [data-fk="${f.k}"]`); if (!w) continue;
        const inp = w.querySelector("input"), tg = w.querySelector("[data-autotag]"), auto = f.readonly || v[f.k] == null || v[f.k] === "";
        if (auto && inp && document.activeElement !== inp) inp.value = Math.round(f.auto(v)).toLocaleString("en-CA");
        if (tg) tg.textContent = auto ? "calculated" : "your figure · clear to recalculate";
      }
    }
  }
}
function rerenderCard(id, focusSel) {
  const el = $("svList").querySelector(`.it[data-id="${id}"]`);
  if (!el) return;
  el.outerHTML = cardHTML(BY[id], showCat());
  fillCards();
  // Give focus back only to keyboard users (or to a new row's first box). Re-focusing a switch or star after
  // a mouse click makes the next click on it do nothing inside the Claude viewer.
  const keepFocus = focusSel && (viaKey || !/data-sw|data-star|data-add/.test(focusSel));
  if (keepFocus) { const f = $("svList").querySelector(`.it[data-id="${id}"] ${focusSel}`); if (f) focusInList(f); }
}
let viaKey = false;
document.addEventListener("keydown", () => { viaKey = true; }, true);
document.addEventListener("pointerdown", () => { viaKey = false; }, true);
// Put focus back without letting the browser scroll anything outside the options list. A plain focus()
// scrolls every ancestor, and inside the Claude viewer that pushes the whole page out of its frame.
function focusInList(el) {
  el.focus({ preventScroll: true });
  const L = $("svList"), r = el.getBoundingClientRect(), lr = L.getBoundingClientRect();
  if (r.bottom > lr.bottom) L.scrollTop += r.bottom - lr.bottom + 12;
  else if (r.top < lr.top) L.scrollTop -= lr.top - r.top + 12;
}
function refresh() { calc(); renderDash(); renderTabs(); fillCards(); save(); }

function parseField(f, raw) {
  if (f.type === "bool") return !!raw;
  if (f.type === "select") return raw;
  if (f.auto && String(raw).trim() === "") return null;   // cleared: back to the calculated figure
  let n = +String(raw).replace(/[^\d.\-]/g, "") || 0;
  if (f.type === "int") n = Math.round(n);
  if (f.type === "pct") n = clamp(n, 0, 100);
  if (f.min != null) n = Math.max(f.min, n);
  if (f.max != null) n = Math.min(f.max, n);
  return n;
}
function fieldOf(d, el) { const k = el.dataset.k; return el.dataset.r != null ? d.rows.fields.find(f => f.k === k) : (d.fields || []).find(f => f.k === k); }
function setField(el, fromBlur) {
  const card = el.closest(".it[data-id]"); if (!card) return;
  const d = BY[card.dataset.id], f = fieldOf(d, el); if (!f) return;
  const s = st(d.id), tgt = el.dataset.r != null ? s.v.rows[+el.dataset.r] : s.v;
  tgt[f.k] = parseField(f, f.type === "bool" ? el.checked : el.value);
  if (fromBlur && f.type === "money") el.value = (f.auto && tgt[f.k] == null ? Math.round(f.auto(tgt)) : num(tgt[f.k])).toLocaleString("en-CA");
  refresh();
}

const list = $("svList");
const ownScroll = el => getComputedStyle(el).overflowY === "auto";
// Back to the first option: inside the panel on wide screens, on the page when it's one column
function toListTop() {
  if (ownScroll(list)) { list.scrollTop = 0; return; }
  const sv = document.querySelector(".sv"), y = sv.getBoundingClientRect().top + window.scrollY - 14;
  if (window.scrollY > y) window.scrollTo(0, y);
}
// Wheel/trackpad scrolling, done by hand: over the right panel only the options list moves, anywhere else
// only the dashboard moves, and the page never does. Doing it ourselves keeps the Claude viewer (which wraps
// this page in a frame) from swallowing the wheel when a list reaches its end.
document.querySelector(".app").addEventListener("wheel", e => {
  if (e.ctrlKey) return;                                    // pinch-zoom
  const pane = e.target.closest(".sv") ? list : document.querySelector(".dash");
  if (!ownScroll(pane)) return;                             // one-column layout: normal page scrolling
  const ta = e.target.closest("textarea");                  // let a notes box scroll itself first
  if (ta && ta.scrollHeight > ta.clientHeight && (e.deltaY < 0 ? ta.scrollTop > 0 : ta.scrollTop + ta.clientHeight < ta.scrollHeight - 1)) { e.stopPropagation(); return; }
  const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? pane.clientHeight : 1;
  pane.scrollTop += e.deltaY * k;
  e.preventDefault(); e.stopPropagation();
}, { passive: false });
list.addEventListener("change", e => {
  const t = e.target;
  if (t.matches("[data-sw]")) {
    const id = t.closest(".it").dataset.id, s = st(id);
    s.on = t.checked;
    calc(); renderDash(); renderTabs(); save();
    if (S.tab === "on" && !S.q.trim() && !s.on) renderList(); else rerenderCard(id, "[data-sw]");
    return;
  }
  if (t.matches("[data-k]") && (t.type === "checkbox" || t.tagName === "SELECT")) setField(t);
});
list.addEventListener("input", e => {
  if (e.target.matches("[data-note]")) { st(e.target.closest(".it").dataset.id).note = e.target.value; save(); return; }
  if (e.target.matches("input[type=text][data-k]")) setField(e.target);
});
list.addEventListener("focusout", e => {
  const el = e.target;
  if (!el.matches("input[type=text][data-k]") || el.readOnly) return;
  const card = el.closest(".it[data-id]"), f = card && fieldOf(BY[card.dataset.id], el);
  if (f && f.auto) { fillCards(); return; }   // typed values were already saved on input; just redisplay
  setField(el, true);
});
list.addEventListener("click", e => {
  const star = e.target.closest("[data-star]");
  if (star) {
    const id = star.closest(".it").dataset.id;
    if (S.fav[id]) delete S.fav[id]; else S.fav[id] = true;
    save(); renderTabs();
    if (S.tab === "fav" && !S.q.trim() && !S.fav[id]) renderList(); else rerenderCard(id, "[data-star]");
    return;
  }
  const add = e.target.closest("[data-add]"), rm = e.target.closest("[data-rm]");
  if (!add && !rm) return;
  const id = e.target.closest(".it").dataset.id, d = BY[id], s = st(id);
  if (add) s.v.rows.push(rowDefaults(d)); else s.v.rows.splice(+rm.dataset.rm, 1);
  refresh(); rerenderCard(id, add ? ".rowbox:last-of-type input" : "[data-add]");
});
$("svTabs").addEventListener("click", e => {
  const b = e.target.closest("[data-tab]"); if (!b) return;
  S.tab = b.dataset.tab; S.q = ""; $("svSearch").value = ""; save();
  renderTabs(); renderList(); toListTop();
});
$("svSearch").addEventListener("input", e => { S.q = e.target.value; renderTabs(); renderList(); toListTop(); });
let resetArmed = null;
$("svReset").addEventListener("click", e => {
  const b = e.currentTarget;
  if (!resetArmed) { b.textContent = "Click again to turn all off"; resetArmed = setTimeout(() => { resetArmed = null; b.textContent = "Turn all off"; }, 3000); return; }
  clearTimeout(resetArmed); resetArmed = null; b.textContent = "Turn all off";
  for (const s of Object.values(S.sv)) if (s) s.on = false;   // entries, notes and favorites stay
  refresh(); renderList();
});

$("asof").textContent = "as of " + now.toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
for (const [id, k] of [["rrspRoom", "rrsp"], ["tfsaRoom", "tfsa"]]) {
  const el = $(id);
  el.addEventListener("input", () => { S.room[k] = +el.value.replace(/[^\d.]/g, "") || 0; renderRooms(); save(); });
  el.addEventListener("blur", () => renderRooms());
}
// ---------- tax years ----------
function renderYears() {
  $("years").innerHTML = TY.years().map(y => y === YR
    ? `<span class="yr on" aria-current="page">${y}</span>`
    : `<button type="button" class="yr" data-yr="${y}">${y}</button>`).join("")
    + `<button type="button" class="yr add" id="yrAdd" aria-label="Add the next tax year"><span aria-hidden="true">+</span> Add</button>`;
}
$("years").addEventListener("click", e => {
  const b = e.target.closest("[data-yr]");
  if (b) { switchYear(+b.dataset.yr); return; }
  if (e.target.closest("#yrAdd")) { TY.add(); renderYears(); }
});
function yearLabels() {
  $("yrSub").textContent = `${YR} tax year`;
  $("yrNote").textContent = YR > 2026 ? " · 2026 rates until the " + YR + " amounts are added" : "";
  $("delYear").hidden = YR === 2026;
  $("delYear").textContent = `Delete ${YR} page`;
  $("delT").textContent = `Delete the ${YR} page?`;
  $("delYesLbl").textContent = `Delete ${YR}`;
  $("delYearTxt").textContent = YR;
}
// Switch years in place (no page reload, so no flash)
function switchYear(y) {
  save();
  TY.setActive(y); YR = TY.active(); KEY = TY.key(YR);
  loadYear(); yearDates(); yearLabels();
  delModal.hidden = true;
  renderJobs(); calc(); renderDash(); renderTabs(); renderList(); renderYears();
  toListTop();
}
yearLabels();
const delModal = $("delModal");
$("delYear").addEventListener("click", () => { delModal.hidden = false; $("delNo").focus({ preventScroll: true }); });
$("delNo").addEventListener("click", () => { delModal.hidden = true; $("delYear").focus({ preventScroll: true }); });
delModal.addEventListener("keydown", e => { if (e.key === "Escape") { delModal.hidden = true; $("delYear").focus({ preventScroll: true }); } });
$("delYes").addEventListener("click", () => { const gone = YR; TY.remove(gone); YR = TY.active(); KEY = TY.key(YR); loadYear(); yearDates(); yearLabels(); delModal.hidden = true; renderJobs(); calc(); renderDash(); renderTabs(); renderList(); renderYears(); });
renderYears();

// The Sole Proprietor or Property Rental page open in another tab: pick up their changes
// Only redraw when something really changed: the Claude viewer echoes this page's own saves back as storage
// events, and redrawing the list in the middle of a click swallows that click.
let lastWO = typeof WO !== "undefined" ? localStorage.getItem(WO.LS) : null;
window.addEventListener("storage", e => {
  if (e.newValue === e.oldValue) return;
  if (typeof WO !== "undefined" && e.key === WO.LS) { if (e.newValue === lastWO) return; lastWO = e.newValue; refresh(); renderList(); }
  if (e.key === TY.FAV) { const f = TY.fav(); if (f && JSON.stringify(f) !== JSON.stringify(S.fav)) { S.fav = f; renderTabs(); renderList(); } }
  if (e.key === KEY) {   // the rental page edits only the rental option
    try {
      const o = JSON.parse(e.newValue || "null"), r = o && o.sv && o.sv.inv_rental;
      if (r && JSON.stringify(r) !== JSON.stringify(S.sv.inv_rental)) { S.sv.inv_rental = r; refresh(); renderList(); }
    } catch (err) { }
  }
});
renderJobs(); calc(); renderDash(); renderTabs(); renderList(); save();
