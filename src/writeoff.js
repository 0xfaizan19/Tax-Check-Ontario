// ===== Write-off Planner: shared data and rules =====
// Loaded by both pages. The home page reads the saved plan to deduct its business write-offs from the
// side business; the planner page shows and edits the plan. The plan lives in this browser's storage.
const OPTIONS=[
 // id,name,group,kind,how,line,rate,fy,pendBefore,pendAfter,cap,amt,bus,note
 ["laptop","Laptop or computer","gear","cca","CCA Class 50","9936",.55,1,0,0,0,2000,1,"100% in year one (law since March 2026, Bill C-15) if it's in use by Dec 31, 2026. Also monitors, tablets and printers."],
 ["phone","Phone (the device)","gear","cca","CCA Class 50","9936",.55,1,0,0,0,1200,.8,"100% in year one if in use by Dec 31, 2026. Set your business %. The monthly plan is a separate running cost."],
 ["network","Router & network gear","gear","cca","CCA Class 46","9936",.3,1,0,0,0,400,1,"100% in year one if in use by Dec 31, 2026."],
 ["furniture","Desk, chair, shelving","gear","cca","CCA Class 8","9936",.2,.3,0,1,0,1500,1,"Furniture and equipment that costs $500 or more. 30% in year one now; 100% if the proposed Sept 2026 rule passes."],
 ["camera","Camera, lighting, audio gear","gear","cca","CCA Class 8","9936",.2,.3,0,1,0,2500,1,""],
 ["machine","Tools or machinery ($500+)","gear","cca","CCA Class 8","9936",.2,.3,0,1,0,3000,1,""],
 ["smalltools","Tools under $500 each","gear","cca","CCA Class 12","9936",1,1,1,1,0,400,1,"Written off in full right away."],
 ["software","Software you buy outright","gear","cca","CCA Class 12","9936",1,1,1,1,0,600,1,"Subscriptions are a running cost instead."],
 ["car","Gas car (up to $39,000)","vehicle","cca","CCA Class 10","9936",.3,.45,0,0,0,35000,.6,"Business % = business km ÷ total km. You need a logbook."],
 ["luxcar","Car over $39,000","vehicle","cca","CCA Class 10.1","9936",.3,.45,0,0,44070,60000,.6,"CCA is only on the first $39,000 + HST."],
 ["ev","Electric car","vehicle","cca","CCA Class 54","9936",.3,1,0,0,68930,50000,.6,"100% in year one (law since March 2026). Capped at $61,000 + HST."],
 ["truck","Pickup or van mainly for hauling","vehicle","cca","CCA Class 10","9936",.3,.45,0,0,0,45000,.9,"If it's used over 50% to haul goods or equipment, the $39k cap doesn't apply."],
 ["lease","Car lease (12 months)","vehicle","exp","Vehicle expenses","9281",1,1,0,0,14916,7200,.6,"Counted up to $1,100/month + HST."],
 ["saas","Software subscriptions & AI tools","spend","exp","Office expenses","8810",1,1,0,0,0,1200,1,""],
 ["ads","Ads, website, marketing","spend","exp","Advertising","8521",1,1,0,0,0,3000,1,""],
 ["courses","Courses & training","spend","exp","Other expenses","9270",1,1,0,0,0,1500,1,"Must build skills for the business you already run."],
 ["prof","Accountant or lawyer","spend","exp","Professional fees","8860",1,1,0,0,0,1000,1,""],
 ["insure","Business insurance","spend","exp","Insurance","8690",1,1,0,0,0,800,1,"Liability, professional (E&O), contents."],
 ["space","Coworking desk or storage unit","spend","exp","Rent","8910",1,1,0,0,0,2400,1,""],
 ["travel","Business trip or conference","spend","exp","Travel","9200",1,1,0,0,0,2000,1,"Meals on the trip are only 50%."],
 ["meals","Client meals","spend","exp","Meals & entertainment","8523",1,.5,0,0,0,600,1,"Only half is deductible."],
 ["plans","Phone & internet plans","spend","exp","Telephone & utilities","9220",1,1,0,0,0,1500,.7,"Set your business %."],
 ["inventory","Inventory to resell","spend","cogs","Cost of goods sold","8518",0,0,0,0,0,5000,1,"Only deductible once it sells. Stock still on hand on Dec 31 counts next year."],
 ["phsp","Health & dental plan (PHSP)","people","exp","Other expenses","9270",1,1,0,0,0,3000,1,"Up to $1,500 per adult, $750 per child. Your business must be your main income, or your other income under $10k."],
 ["family","Wages to spouse or kids","people","exp","Salaries & wages","9060",1,1,0,0,0,10000,1,"Real work at a fair rate, paid through payroll with T4s. They pay tax on it, usually at a lower rate."],
 ["home","Home office share of rent & utilities","people","exp","Business-use-of-home","9945",1,1,0,0,0,3000,1,"Can't create a business loss. Any excess carries forward."],
 ["rrsp","RRSP contribution","personal","pers","Personal deduction","T1 20800",1,1,0,0,0,10000,1,"The money stays yours. Limit: 18% of last year's earned income, up to $33,810. Deadline March 1, 2027. Lowers income tax, not CPP."],
 ["fhsa","FHSA contribution","personal","pers","Personal deduction","T1 20805",1,1,0,0,0,8000,1,"First-time home buyers: $8,000 a year. Lowers income tax, not CPP."]
].map(a=>({id:a[0],name:a[1],group:a[2],kind:a[3],how:a[4],line:a[5],rate:a[6],fy:a[7],pb:!!a[8],pa:!!a[9],cap:a[10],amt:a[11],bus:a[12],note:a[13]}));

// ===== Tax years =====
// Each year keeps its own memory (jobs, switches, entries, notes, room, plans); favorites are shared.
// 2026 keeps the original storage keys so earlier entries carry over.
const TY = (() => {
  const LIST = "three-job-tax-years", ACT = "three-job-tax-active", FAV = "three-job-tax-fav";
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const del = k => { try { localStorage.removeItem(k); } catch (e) { } };
  function years() {
    let y = null; try { y = JSON.parse(get(LIST) || "null"); } catch (e) { }
    if (!Array.isArray(y) || !y.length) y = [2026, 2027];
    return [...new Set(y.map(Number).filter(n => n >= 2026))].sort((a, b) => a - b);
  }
  function active() { const y = years(), a = Number(get(ACT)); return y.includes(a) ? a : y[0]; }
  const key = y => Number(y) === 2026 ? "three-job-tax-2026-v2" : "three-job-tax-" + y;
  const woKey = y => Number(y) === 2026 ? "writeoff-planner-v1" : "writeoff-planner-" + y;
  function setActive(y) { set(ACT, String(y)); }
  function add() { const y = years(), n = y[y.length - 1] + 1; y.push(n); set(LIST, JSON.stringify(y)); return n; }
  function remove(yr) {
    yr = Number(yr); const all = years(), y = all.filter(v => v !== yr);
    if (!y.length || yr === 2026) return;   // the first year always stays
    if (active() === yr) setActive(y.filter(v => v < yr).pop() || y[0]);   // land on the year before
    set(LIST, JSON.stringify(y)); del(key(yr)); del(woKey(yr));
  }
  function fav() {
    try {
      const f = JSON.parse(get(FAV) || "null"); if (f && typeof f === "object") return f;
      const old = JSON.parse(get(key(2026)) || "null");   // before years existed, favorites lived in the 2026 data
      return old && old.fav && typeof old.fav === "object" ? old.fav : null;
    } catch (e) { return null; }
  }
  function saveFav(f) { set(FAV, JSON.stringify(f)); }
  return { years, active, key, woKey, setActive, add, remove, fav, saveFav, FAV };
})();

const WO = (() => {
  const lsKey = () => TY.woKey(TY.active());   // follows the selected year; 2026 uses the standalone planner's key
  const blank = () => ({ se: 60000, emp: 0, when: "after", pending: false, filter: "all", items: {} });
  function load() {
    let st = blank();
    try { const v = JSON.parse(localStorage.getItem(lsKey()) || "null"); if (v && typeof v === "object") st = Object.assign(st, v); } catch (e) { /* no storage: start fresh */ }
    if (!st.items || typeof st.items !== "object") st.items = {};
    OPTIONS.forEach(o => { if (!st.items[o.id]) st.items[o.id] = { amt: o.amt, bus: o.bus, on: false }; });
    return st;
  }
  function save(st) { try { localStorage.setItem(lsKey(), JSON.stringify(st)); } catch (e) { } }
  // Deduction in 2026, 2027, 2028 for one option
  function sched(o, amt, bus, st) {
    if (o.kind === "cogs") return [0, 0, 0];
    const base = o.cap ? Math.min(amt, o.cap) : amt;
    if (o.kind !== "cca") return [base * o.fy * bus, 0, 0];
    const full = st.pending && (st.when === "after" ? o.pa : o.pb);
    const y1 = base * (full ? 1 : o.fy), u1 = base - y1, y2 = u1 * o.rate, y3 = (u1 - y2) * o.rate;
    return [y1 * bus, y2 * bus, y3 * bus];
  }
  // Business write-offs in the plan for 2026 (RRSP/FHSA cards are personal and left out)
  function bizDed(st) {
    st = st || load();
    return OPTIONS.reduce((s, o) => { const it = st.items[o.id]; return it && it.on && o.kind !== "pers" ? s + sched(o, it.amt, it.bus, st)[0] : s; }, 0);
  }
  function count(st) { st = st || load(); return OPTIONS.filter(o => st.items[o.id] && st.items[o.id].on && o.kind !== "pers").length; }
  return { get LS() { return lsKey(); }, OPTIONS, load, save, sched, bizDed, count };
})();
