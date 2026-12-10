// The Write-off Planner page's plan, deducted from the side business on this page.
ITEMS.push({
  id: "auto_writeoff_plan", cat: "work", kind: "auto",
  q: "Purchases planned on my Sole Proprietor page", name: "Business write-offs from the Sole Proprietor page", lines: "T2125",
  hint: "Everything you add to your plan on the Sole Proprietor page (the tab under the main figures) is deducted from your side business here. Needs \"I have a side business\" switched on. RRSP and FHSA cards in the planner aren't included; enter those under Savings.",
  tags: "sole proprietor write-off planner purchases equipment computer car cca business expenses plan",
  ded(v, C, X) {
    if (X.hh.bizNet === undefined || typeof WO === "undefined") return;
    C.ded += WO.bizDed();
  },
  post(v, C, X) {
    if (typeof WO === "undefined") return;
    const d = WO.bizDed(), n = WO.count();
    if (!d) return;
    if (X.hh.bizNet === undefined) return X.say(`Your plan has ${fmt(d)} of write-offs, but they only count once "I have a side business" is switched on.`);
    X.say(`Deducting ${fmt(d)} of planned write-offs (${n} item${n === 1 ? "" : "s"}) from your side business.`);
  },
  val: (R, S) => ({ n: S, t: S ? fmt(S) + " saved" : "Nothing planned" })
});
