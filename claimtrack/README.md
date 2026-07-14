# ClaimTrack

A standalone platform for recording **Medicaid claims and payments** for an
orthodontic practice. Built for the CDT codes this practice bills:

| Diagnostic | Orthodontic |
|---|---|
| **D0330** Panoramic radiographic image | **D8010** Limited treatment — primary dentition |
| **D0340** Cephalometric radiographic image | **D8020** Limited treatment — transitional dentition |
| **D0350** Oral/facial photographic image | **D8080** Comprehensive treatment — adolescent dentition |
| **D0470** Diagnostic casts | **D8660** Pre-orthodontic exam (growth monitoring) |
| | **D8670** Periodic orthodontic treatment visit |
| | **D8680** Orthodontic retention |

It is a **completely self-contained app** — no accounts, no server, no cloud
setup. All data is stored in your browser (localStorage). Use
**Reports → Backup** to export/restore a JSON snapshot and CSV files.

---

## What it does

- **Dashboard** — total billed, collected (with collection %), outstanding, and
  denial rate, plus a "billed by procedure code" breakdown.
- **Claims** — create claims with CDT procedure line items, search and filter by
  status (`draft → submitted → partial → paid`, plus `denied` / `appealed`),
  and drill into any claim.
- **Payment & EOB reconciliation** — record Medicaid remittances (EFT / check /
  EOB reference) against a claim; status and outstanding balance update
  automatically. Post per-line **allowed / paid / adjustment** amounts for full
  EOB reconciliation, with a mismatch warning if line totals don't match
  recorded payments.
- **Patients** — a registry with each patient's full claim & payment history and
  lifetime billed/collected totals. Patients are created automatically when you
  add a claim.
- **Reports** — accounts-receivable **aging** (0–30 / 31–60 / 61–90 / 90+ days),
  CSV export of claims and payments, and full JSON **backup / restore**.
- **Fee Schedule** — edit the billed amount for each CDT code (prefills new claim
  lines), toggle codes on/off, or add new codes.

---

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

Build a static bundle to deploy anywhere (Vercel, Netlify, GitHub Pages, or just
open the files):

```bash
npm run build      # outputs to dist/
npm run preview    # serve the production build locally
```

The build is a plain static site — there is no backend to run.

---

## Your data

- Everything lives in **this browser, on this computer**. It is private and never
  leaves the machine.
- **Back up regularly:** Reports → *Download Full Backup (JSON)*. Clearing browser
  data or switching computers will otherwise lose your records.
- Restore a backup on any machine with Reports → *Restore From Backup*.

### Want multi-device / multi-staff sync instead?

The whole data layer is isolated in `src/store.js`. Swapping localStorage for a
cloud database (e.g. Supabase) means reimplementing that one file's functions —
the UI doesn't change. Ask and this can be added.

---

## Project layout

```
src/
  store.js            data layer: localStorage, seeded CDT codes, all mutations
  ui.jsx              design system: palette, CSS, shared components
  App.jsx             app shell + navigation
  views/
    Dashboard.jsx     billing overview + billed-by-code
    Claims.jsx        claims list, new-claim form, claim detail + payments
    Patients.jsx      patient registry + per-patient ledger
    Reports.jsx       aging, CSV export, JSON backup/restore
    Codes.jsx         editable CDT fee schedule
```
