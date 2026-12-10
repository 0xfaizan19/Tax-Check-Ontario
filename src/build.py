# Builds the two pages from src/.
#   python3 build.py   -> ../index.html (Tax Check), ../sole-proprietor.html, ../rental.html
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
rd = lambda *p: open(os.path.join(here, *p)).read()
order = ["core.js", "health_savings_family_other.js", "work.js", "home_learning.js", "invest_giving.js", "ontario_ended.js", "planner_link.js"]
items = [f for f in order if os.path.exists(os.path.join(here, "items", f))]
items += sorted(f for f in os.listdir(os.path.join(here, "items")) if f.endswith(".js") and f not in order)
def js(parts):
    out = "\n".join(parts)
    assert "</script" not in out.lower(), "script terminator inside JS"
    return out
base = [rd("engine.js"), "// ---- writeoff.js ----\n" + rd("writeoff.js")] + [f"// ---- items/{f} ----\n" + rd("items", f) for f in items]
out_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "..")
# Tax Check
page = rd("shell.html").replace("/*__CSS__*/", rd("style.css")).replace("/*__JS__*/", js(base + [rd("ui.js")]))
cut = page.index("</style>") + len("</style>")
page = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="color-scheme" content="light dark">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<meta name="description" content="Ontario 2026 tax estimator for people with more than one job: tax withheld, tax owed, refunds and about 200 tax-saving situations.">\n'
        + page[:cut] + '\n<style>[hidden]{display:none!important}</style>\n</head>\n<body>\n' + page[cut:] + '\n</body>\n</html>\n')
open(os.path.join(out_dir, "index.html"), "w").write(page)
# Sole Proprietor (write-off planner)
plan = rd("planner_shell.html").replace("/*__CSS__*/", rd("planner.css")).replace("/*__JS__*/", js(base + [rd("planner.js")]))
open(os.path.join(out_dir, "sole-proprietor.html"), "w").write(plan)
# Property Rental (shares the sub-page styles)
rent = rd("rental_shell.html").replace("/*__CSS__*/", rd("planner.css") + rd("rental.css")).replace("/*__JS__*/", js(base + [rd("rental.js")]))
open(os.path.join(out_dir, "rental.html"), "w").write(rent)
print("wrote index.html", round(len(page) / 1024), "KB, sole-proprietor.html", round(len(plan) / 1024), "KB, rental.html", round(len(rent) / 1024), "KB to", os.path.abspath(out_dir))
