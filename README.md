# 🛒 GroceryMart — Grocery Management System

A complete, **offline-first** grocery management web app built as a solo project. Manage your **customers**, track **inventory**, and make **professional bills / invoices** with automatic totals, tax, discounts, payments, printing, and CSV export — all in the browser with **zero backend**.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?logo=javascript&logoColor=black)
![No backend](https://img.shields.io/badge/backend-none-success)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## ✨ Features

### 👥 Customers — full CRUD + history
- **Add, edit, delete** customers with a validated form (name, phone, email, address, city, state, pincode, GSTIN, notes)
- **Search** across name / phone / email / city / GSTIN, **sort** (name, recently added, total spent, most bills, outstanding dues), **pagination**
- **Duplicate-phone guard**, inline validation, confirm dialogs
- **Customer profile page**: contact details, lifetime spend, total paid, outstanding balance, last visit, complete billing history, one-click **New bill**
- **Export customers to CSV**
- Deleting a customer **keeps past bills** (with saved snapshots) intact

### 🧾 Bill making — complete invoicing
- **New bill / invoice** builder with auto **invoice numbering** (configurable prefix, e.g. `INV-0001`)
- Pick an **existing customer**, use a **walk-in**, enter details manually, or **quick-add a new customer** without leaving the form
- **Line items**: pick from **inventory** (auto-fills name, unit, price) or add **custom items**; quantity stepper; unit; price; live line totals
- **Discounts** (flat amount or %), **tax / GST rate %**, **shipping / extra charges**, automatic rounding
- **Payment**: method (Cash / Card / UPI / Bank Transfer / Wallet / Other), **amount paid**, **balance due**, **payment status** (Paid / Partial / Unpaid)
- **Live stock check** — warns when an item exceeds available stock; **inventory is decremented on save**, **restored on edit/delete**
- **Save**, **edit** existing bills, **delete** (restores stock), **print**, **save as PDF** (browser print), **export invoice CSV**
- **Print-friendly invoice template** (hides app chrome; clean A4 layout)
- **Bills history**: search, filter by status / payment / date range, totals footer, bulk **CSV export**

### 📦 Inventory
- **Products** CRUD (name, SKU, category, unit, sale price, cost price, stock, low-stock threshold)
- **Stock adjust** +/−, **low-stock & out-of-stock alerts**, category filter, sort, search, **CSV export**
- Stock value summary

### 📊 Dashboard & Reports
- **Dashboard**: total sales, today's sales, customers, products, outstanding dues, avg bill, **14-day sales chart**, top products, recent bills, low-stock alerts
- **Reports**: date-range sales summary, sales-over-time chart, **top products**, **top customers**, **payment-method breakdown**, tax/discount totals, CSV export

### ⚙️ Settings & data
- **Shop profile** (name, tagline, address, phone, email, GSTIN)
- **Billing defaults**: currency + symbol (INR/USD/EUR/GBP/…), default tax rate, invoice prefix, low-stock threshold
- **Dark mode** (light/dark, persisted)
- **Offline-first**: everything saved to browser `localStorage`; **nothing sent to any server**
- **Backup / restore** JSON, **load demo data**, **reset all data**

### 🎨 Polish
- Clean modern UI, responsive (mobile-friendly sidebar), toasts, modals, empty states, accessible labels
- No CSS framework, no charting library — hand-built design system + lightweight SVG charts

---

## 🚀 Getting started

**Prerequisites:** [Node.js](https://nodejs.org/) 18+ (tested on 24) and npm.

```bash
# 1. install dependencies
npm install

# 2. start the dev server (http://localhost:5173)
npm run dev

# 3. build for production
npm run build        # outputs to ./dist

# 4. preview the production build
npm run preview
```

On first run you'll see **demo data** (a sample shop *GroceryMart* with 8 customers, 31 products, 8 bills).
You can clear it in **Settings → Reset all data** or reload it with **Settings → Load demo data**.

### Static hosting
After `npm run build`, serve the `./dist` folder with any static host (GitHub Pages, Netlify, Vercel, `npx serve dist`, …). No server-side code required.

---

## 🗂️ Project structure

```
.
├── index.html
├── vite.config.js
├── package.json
├── public/                  # static assets
└── src
    ├── main.jsx             # app entry (providers + router)
    ├── App.jsx              # routes
    ├── styles/app.css       # design system + print + dark mode + responsive
    ├── context
    │   ├── StoreContext.jsx # single source of truth: CRUD + persistence + stock + invoice logic
    │   └── ToastContext.jsx # notifications
    ├── components           # reusable UI (Layout, Modal, ConfirmDialog, CustomerForm, ProductForm,
    │                        #   InvoiceTemplate, BarChart, StatCard, SearchInput, EmptyState, …)
    ├── pages                # Dashboard, Customers, CustomerDetail, Products, Billing,
    │                        #   Bills, BillDetail, Reports, Settings
    ├── data/seed.js         # default settings + realistic demo dataset
    └── utils
        ├── format.js        # currency / dates / ids / rounding
        ├── invoice.js       # totals math, invoice numbering, payment status
        ├── csv.js           # CSV export + file download
        └── storage.js       # localStorage load/save/backup
```

---

## 🧠 How it works

**State.** A single React context (`StoreContext`) holds the whole database and persists it to `localStorage` under `grocerymart.db.v1`. Shape:

```js
{
  customers: [ { id, name, phone, email, address, city, state, pincode, gstin, notes, createdAt, updatedAt } ],
  products:  [ { id, name, sku, category, unit, price, cost, stock, lowStock, createdAt, updatedAt } ],
  bills:     [ { id, invoiceNo, date, customerId, customerName, customerPhone, customerAddress,
                 items: [ { id, productId, name, unit, qty, price } ],
                 discountType, discountValue, taxRate, shipping,
                 subtotal, discountAmount, taxAmount, total, amountPaid, balance, status,
                 paymentMethod, notes, createdAt, updatedAt } ],
  settings:  { shopName, tagline, address, city, state, pincode, phone, email, gstin,
               currency, currencySymbol, taxRate, invoicePrefix, lowStockThreshold, theme },
  meta:      { invoiceSeq }
}
```

**Invoice math** (`utils/invoice.js`, pure + unit-testable):
`subtotal → discount (flat or %) → tax on discounted subtotal → + shipping → total`, with 2-dp rounding.
`balance = total − amountPaid`; `status = paid | partial | unpaid`.

**Stock** is adjusted atomically when a bill is saved (`deductStock`), restored on edit (`restoreStock` then re-apply) and delete. Only line items linked to an inventory product affect stock.

**Bills snapshot** customer name/phone/address at the time of sale, so history stays accurate even if a customer is later edited or removed.

---

## 🛠️ Tech stack

- **React 19** + **React Router 7**
- **Vite 6** (dev server + production build)
- **Vanilla CSS** (custom design tokens, dark mode, print, responsive)
- **No backend / no database server** — `localStorage` persistence; optional JSON backup
- No external runtime services; works fully offline

---

## ♿ Accessibility & UX notes
Semantic buttons/labels, keyboard-escapable modals (`Esc`), `aria-*`, focus styling, reduced-motion-friendly transitions, responsive layout, and clear success/error toasts.

## 🖨️ Printing invoices
Open a bill → **Print / Save PDF**. The print stylesheet hides app chrome and prints only the invoice. Use your browser's *Save as PDF* destination to export a PDF.

---

## 📄 License
[MIT](LICENSE) © 2026 GroceryMart. Built as a solo project.
