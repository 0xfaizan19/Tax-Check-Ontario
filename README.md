# Three-Job Tax Check

Ontario 2026 tax estimator for people with more than one job: tax withheld, tax owed, CPP/EI refunds, RRSP/TFSA room, and about 200 on/off tax-saving situations.

- **index.html** is the Tax Check page. **sole-proprietor.html** (write-off planner) and **rental.html** (Property Rental) are reached from the tabs under the main figures. Upload all three to GitHub Pages.
- Sole Proprietor reads the side business and job income saved by the Tax Check page, and its plan's business write-offs are deducted from that side business there.
- Property Rental edits the same rental figures as the Tax Check page's "I rent out a property" option (expense detail, repairs, CCA), and shows the tax effect from the Tax Check calculation. All pages share this browser's storage.
- Visitors' entries, notes and favorites are saved in their own browser only. Nothing is sent anywhere.
- Rates and benefit amounts are for the 2026 tax year.

## Changing it

The source is in `src/`:

| File | What it holds |
|---|---|
| `engine.js` | 2026 federal and Ontario tax rules |
| `items/*.js` | the on/off tax-saving options |
| `ui.js`, `shell.html`, `style.css` | the Tax Check page |
| `writeoff.js` | write-off options and rules shared by both pages |
| `planner.js`, `planner_shell.html`, `planner.css` | the Sole Proprietor page (planner.css is shared by both sub-pages) |
| `rental.js`, `rental_shell.html`, `rental.css` | the Property Rental page |

After editing, rebuild and test:

```
cd src
node test.js        # must end with "0 errors"
python3 build.py    # rewrites ../index.html, ../sole-proprietor.html and ../rental.html
```

Then upload the three pages to GitHub.
