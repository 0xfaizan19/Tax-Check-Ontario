// ===== Write-off Planner page =====
// Runs after engine.js, items/*.js and writeoff.js. Reads the Tax Check page's saved jobs and side business
// (same browser storage) so the plan uses the real business profit and job income.
{
const OPTIONS = WO.OPTIONS;
const MAIN_KEY = TY.key(TY.active());

// ---- 2026 tax + self-employed CPP (approximate, as in the standalone planner) ----
const FED = [[58523, .14], [117045, .205], [181440, .26], [258482, .29], [Infinity, .33]];
const ONT = [[53891, .0505], [107785, .0915], [150000, .1116], [220000, .1216], [Infinity, .1316]];
const FED_BPA = 16452, ON_BPA = 12989, YMPE = 74600, YAMPE = 85000, EXEMPT = 3500;
function bracket(x, b) { let t = 0, lo = 0; for (const [hi, r] of b) { if (x > lo) t += (Math.min(x, hi) - lo) * r; lo = hi; } return t; }
const basePens = x => Math.max(0, Math.min(x, YMPE) - EXEMPT);
const band2 = x => Math.max(0, Math.min(x, YAMPE) - YMPE);
// A business loss (se < 0) is a non-capital loss: no CPP on it, and it lowers income from the jobs
function burden(seIn, emp, pers) {
  const se = Math.max(0, seIn);
  const E = se + emp;
  const baseSE = Math.max(0, basePens(E) - basePens(emp));
  const cppBase = .119 * baseSE, cpp2 = .08 * Math.max(0, band2(E) - band2(emp));
  const credit = .0495 * baseSE, deduct = cppBase - credit + cpp2;
  const ti = Math.max(0, emp + seIn - deduct - pers);
  const fedTax = Math.max(0, bracket(ti, FED) - .14 * FED_BPA - .14 * credit);
  const on = Math.max(0, bracket(ti, ONT) - .0505 * ON_BPA - .0505 * credit);
  const sur = .2 * Math.max(0, on - 5818) + .36 * Math.max(0, on - 7446);
  return fedTax + on + sur + cppBase + cpp2;
}

// ---- link to the Tax Check page ----
function mainLink() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(MAIN_KEY) || "null"); } catch (e) { }
  const jobs = [{ id: "j1", pay: 50000, on: true }, { id: "j2", pay: 50000, on: true }, { id: "j3", pay: 50000, on: true }];
  if (o && Array.isArray(o.jobs)) o.jobs.forEach(s => { const j = jobs.find(x => x.id === s.id); if (j) { j.pay = Math.max(0, +s.pay || 0); j.on = !!s.on; } });
  const emp = jobs.filter(j => j.on).reduce((s, j) => s + j.pay, 0);
  const sb = o && o.sv && o.sv.side_business;
  if (!sb || !sb.on) return { linked: false, emp };
  const d = ITEMS.find(x => x.id === "side_business");
  const v = {};
  for (const f of d.fields || []) v[f.k] = f.def;
  Object.assign(v, sb.v || {});
  const X = { hh: {} };
  try { d.prof(v, newClaims(), X); } catch (e) { return { linked: false, emp }; }
  return { linked: X.hh.bizNet !== undefined, emp, biz: X.hh.bizNet || 0 };
}

let st = WO.load(), link = mainLink();
const se = () => link.linked ? Math.max(0, link.biz) : st.se;
const emp = () => link.linked ? link.emp : st.emp;
const saving = (biz, pers) => burden(se(), emp(), 0) - burden(se() - biz, emp(), pers);
// Home-office costs can't create a business loss (the excess carries forward); everything else can
const homeCap = (o, d) => o.id === "home" ? Math.min(d, Math.max(0, se())) : d;
const sched = (o, it) => WO.sched(o, it.amt, it.bus, st);
const save = () => WO.save(st);

const $ = id => document.getElementById(id);
const fm = n => (n < 0 ? "-" : "") + "$" + Math.round(Math.abs(n)).toLocaleString("en-CA");
const pc = n => Math.round(n * 100) + "%";
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function badge(o) {
  if (o.kind === "cogs") return ["Only when sold", "b-wait"];
  if (o.kind === "pers") return ["100% · T1 deduction", "b-part"];
  if (o.kind === "exp") return [o.fy < 1 ? "50% this year" : "100% this year", o.fy < 1 ? "b-part" : "b-full"];
  const full = st.pending && (st.when === "after" ? o.pa : o.pb), r = full ? 1 : o.fy;
  return [r >= 1 ? "100% this year" : pc(r) + " in year 1", r >= 1 ? "b-full" : "b-part"];
}
const isFull = o => badge(o)[1] === "b-full";

function renderLink() {
  const box = $("link"), biz = WO.bizDed(st);
  if (link.linked) {
    box.className = "link";
    box.innerHTML = `Linked to your side business on the Tax Check page: profit <b>${fm(link.biz)}</b> before this plan, job income <b>${fm(link.emp)}</b>. `
      + (biz ? `The <b>${fm(biz)}</b> of business write-offs in your plan is deducted from that side business there.` : `Business write-offs you add here are deducted from that side business there.`)
      + ` RRSP and FHSA cards are for planning only; enter those under Savings on the Tax Check page.`;
  } else {
    box.className = "link off";
    box.textContent = `Not linked yet. Switch on "I have a side business" on the Tax Check page (Work tab) to use its profit and your job income here, and to have this plan lower your tax there. Until then, type your own figures below.`;
  }
  for (const [id, val, from] of [["se", se(), "seFrom"], ["emp", emp(), "empFrom"]]) {
    const el = $(id);
    el.readOnly = link.linked;
    if (document.activeElement !== el) el.value = Math.round(val);
    $(from).textContent = link.linked ? "from Tax Check" : "";
  }
}

function render() {
  renderLink();
  $("when").value = st.when; $("pending").checked = st.pending;
  document.querySelectorAll(".fbtn").forEach(b => b.setAttribute("aria-pressed", b.dataset.f === st.filter));
  $("kRate").textContent = fm(saving(100, 0));
  $("grid").innerHTML = OPTIONS.filter(o => st.filter === "full" ? isFull(o) : st.filter === "all" || o.group === st.filter).map(o => {
    const it = st.items[o.id], sc = sched(o, it);
    const sv = o.kind === "pers" ? saving(0, sc[0]) : saving(homeCap(o, sc[0]), 0);
    const [bt, bc] = badge(o), mx = Math.max(sc[0], 1);
    return `<article class="card${it.on ? " on" : ""}"><div class="ch"><div><h3>${esc(o.name)}</h3><div class="how">${esc(o.how)} · line ${esc(o.line)}</div></div><span class="badge ${bc}">${bt}</span></div>
    <div class="ins"><label>Amount<input type="number" min="0" step="100" id="a-${o.id}" value="${it.amt}"></label><label>Business %<input type="number" min="0" max="100" step="5" id="b-${o.id}" value="${Math.round(it.bus * 100)}" ${o.kind === "pers" ? "disabled" : ""}></label></div>
    <div class="nums"><div><span>Deducted 2026</span><b>${fm(sc[0])}</b></div><div class="sv"><span>Saved 2026</span><b>${fm(sv)}</b></div><div><span>Real cost</span><b>${fm(it.amt - sv)}</b></div></div>
    ${o.kind === "cca" && sc[1] > 0 ? `<div class="schedrow"><div class="sched" aria-hidden="true"><i style="height:100%"></i><i style="height:${sc[1] / mx * 100}%"></i><i style="height:${sc[2] / mx * 100}%"></i></div><small>2027 ${fm(sc[1])} · 2028 ${fm(sc[2])} · rest later</small></div>` : ""}
    ${o.note ? `<p class="note">${esc(o.note)}</p>` : ""}
    <button class="add" data-id="${o.id}" aria-pressed="${it.on}">${it.on ? "✓ In your plan" : "Add to plan"}</button></article>`;
  }).join("");
  renderPlan();
}

function renderPlan() {
  const rows = []; let spend = 0, biz = 0, pers = 0, later = 0, home = 0;
  OPTIONS.forEach(o => {
    const it = st.items[o.id]; if (!it.on) return;
    const sc = sched(o, it); spend += it.amt;
    if (o.kind === "pers") pers += sc[0]; else biz += o.id === "home" ? 0 : sc[0], home += o.id === "home" ? sc[0] : 0;
    later += sc[1] + sc[2];
    rows.push(`<tr><td>${esc(o.name)}</td><td>${esc(o.line)}</td><td class="n">${fm(it.amt)}</td><td class="n">${fm(sc[0])}</td><td class="n">${fm(sc[1])}</td></tr>`);
  });
  biz += Math.min(home, Math.max(0, se() - biz));
  const sv = saving(biz, pers);
  $("kSpend").textContent = fm(spend);
  $("kCount").textContent = rows.length ? rows.length + " item" + (rows.length > 1 ? "s" : "") : "Nothing added yet";
  $("kDed").textContent = fm(biz + pers);
  $("kLater").textContent = later > 0 ? "+" + fm(later) + " more in 2027–28" : " ";
  $("kSave").textContent = fm(sv);
  $("kReal").textContent = rows.length ? "Real cost " + fm(spend - sv) + " (" + pc(spend ? (spend - sv) / spend : 0) + " of sticker)" : " ";
  $("plan").innerHTML = rows.length
    ? `<table><thead><tr><th>Item</th><th>Line</th><th class="n">Spend</th><th class="n">Deducted 2026</th><th class="n">Deducted 2027</th></tr></thead><tbody>${rows.join("")}</tbody><tfoot><tr><td>Total</td><td></td><td class="n">${fm(spend)}</td><td class="n">${fm(biz + pers)}</td><td></td></tr><tr><td colspan="3">Business profit after these deductions</td><td class="n">${fm(se() - biz)}</td><td></td></tr></tfoot></table>`
    : `<p class="empty">Press “Add to plan” on any card to see the combined write-off and tax saving here.</p>`;
}

// ---- events ----
const nonneg = v => { const n = parseFloat(v); return isFinite(n) && n >= 0 ? n : 0; };
$("se").addEventListener("change", e => { if (link.linked) return; st.se = nonneg(e.target.value); save(); render(); });
$("emp").addEventListener("change", e => { if (link.linked) return; st.emp = nonneg(e.target.value); save(); render(); });
$("when").addEventListener("change", e => { st.when = e.target.value; save(); render(); });
$("pending").addEventListener("change", e => { st.pending = e.target.checked; save(); render(); });
document.querySelector(".bar").addEventListener("click", e => { const b = e.target.closest(".fbtn"); if (!b) return; st.filter = b.dataset.f; save(); render(); });
$("grid").addEventListener("click", e => { const b = e.target.closest(".add"); if (!b) return; const it = st.items[b.dataset.id]; it.on = !it.on; save(); render(); });
$("grid").addEventListener("change", e => {
  const m = e.target.id.match(/^([ab])-(.+)$/); if (!m) return; const it = st.items[m[2]];
  if (m[1] === "a") it.amt = nonneg(e.target.value); else it.bus = Math.min(100, nonneg(e.target.value)) / 100;
  save(); render();
});
// Tax Check open in another tab: pick up its changes
window.addEventListener("storage", e => { if (e.newValue === e.oldValue || (e.key === WO.LS && e.newValue === JSON.stringify(st))) return; if (e.key === MAIN_KEY) { link = mainLink(); render(); } else if (e.key === WO.LS) { st = WO.load(); render(); } });

const left = Math.ceil((new Date(2026, 11, 31, 23, 59) - new Date()) / 864e5);
if (left >= 0 && left < 400) $("daysLeft").textContent = left + " days left to buy for 2026"; else $("daysLeft").hidden = true;
render();
$("ptYr").textContent = TY.active();
document.title += " " + TY.active();
}
