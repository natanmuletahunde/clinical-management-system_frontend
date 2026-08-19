# Billing Module — Frontend Integration Contract

This is the **frontend source of truth** for the Billing & Payments page. Backend matches these request/response shapes. Field names are not renamed for the frontend.

Same conventions as [LOGIN_BACKEND_INTEGRATION.md](./LOGIN_BACKEND_INTEGRATION.md).

**Frontend route:** `/billing` (sidebar label: **Billing**)  
**Page title:** Billing & Payments  
**Description:** Manage clinic revenue, invoices, and transactions.  
**Base URL:** `/api/v1`  
**Auth:** `Authorization: Bearer <accessToken>` on every call  
**Envelope:** `{ success, data, timestamp }` — frontend reads `response.data`  
**IDs:** strings (same as login user `id`, e.g. `"1"`)  
**JSON:** camelCase (`invoiceNo`, not `invoice_no`)  
**Amounts:** numbers (not `"$450.00"` strings). Frontend formats with `formatCurrency`.  
**Timezone:** `Africa/Addis_Ababa`  
**Permissions:** `billing:view` (open the page, list, detail, stats, activity, export) · `billing:manage` (create invoice, take payment, refund, reminder, statement)

Frontend env: `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`

Role that uses this page: `cashier` (frontend `CASHIER`). System Admin and Clinic Manager also have access. Other roles do not see the menu.

---

## Section checklist (give this to backend)

| Item | Backend must implement |
|---|---|
| Stats URL | `GET /api/v1/billing/stats` |
| List invoices | `GET /api/v1/billing/invoices` |
| Invoice detail | `GET /api/v1/billing/invoices/:id` |
| Create invoice | `POST /api/v1/billing/invoices` |
| Record payment | `POST /api/v1/billing/invoices/:id/payments` |
| Process refund | `POST /api/v1/billing/invoices/:id/refunds` |
| Send reminder | `POST /api/v1/billing/invoices/:id/remind` |
| Recent activity | `GET /api/v1/billing/activity` |
| Charge catalog | `GET /api/v1/billing/services` |
| Patient invoices (chart tab) | `GET /api/v1/patients/:patientId/invoices` |
| Generate statement | `GET /api/v1/billing/statements` |
| Export report | `GET /api/v1/billing/export` |
| Envelope | `{ success, data, timestamp }` |
| List pagination | `data` + `total` + `page` + `pageSize` + `pageCount` (same as Lab) |
| IDs | strings (`"1"`) |
| Status strings | exact Title Case: `Paid` \| `Partial` \| `Pending` \| `Overdue` |
| Payment method strings | exact: `Cash` \| `Card` \| `Insurance` \| `Mobile Money` |
| Permissions | `billing:view`, `billing:manage` (colon form in JWT) |
| Seed cashier | `cashier` / `Admin@123` |

If a column is missing on the current invoices / payments / refunds tables, **add the column** (or a join) so the JSON below can be returned without frontend mapping.

---

## Section 0 — What the Billing page shows (full UI inventory)

The page is an 8/4 split on xl screens: invoice table on the left, Quick Actions + Recent Activity on the right.

Do **not** leave KPI cards, filters, pagination, activity, or invoice line items as frontend constants. Every block below is part of the contract.

### 0.1 Header

| UI | Notes |
|---|---|
| Title | `Billing & Payments` |
| Subtitle | `Manage clinic revenue, invoices, and transactions.` |
| **Export Report** | downloads the **currently filtered** invoice list (CSV). Same query params as the list endpoint. |

Navbar search placeholder on this route: `Search patients, invoices...` (global; not the table search).

### 0.2 KPI cards (3) — must come from `GET /billing/stats`

These are **part of the page**. Do not hardcode them on the frontend.

| Card label | Field | Type | How to compute | Design sample |
|---|---|---|---|---|
| Total Revenue (YTD) | `totalRevenueYtd` | number | sum of `payments.amount` where `receivedAt` is in the current calendar year (clinic TZ) | `1245000` → `$1,245,000.00` |
| Outstanding Balances | `outstandingBalances` | number | sum of `invoice.balance` where `status !== "Paid"` | `42350.5` → `$42,350.50` |
| Today's Collections | `todaysCollections` | number | sum of `payments.amount` where `receivedAt` is today (clinic TZ) | `5120` → `$5,120.00` |

Dashboard reuses collections:

- `dashboard.revenue` = `todaysCollections`
- `dashboard.revenueTrend` = % change vs yesterday (optional; default `0`)

### 0.3 Filters (wired to list query params)

| UI control | Query param | Allowed values |
|---|---|---|
| Date range select | `range` | `30d` \| `7d` \| `month` \| `custom` |
| Custom start (when range = custom) | `from` | `YYYY-MM-DD` |
| Custom end | `to` | `YYYY-MM-DD` |
| Status select | `status` | omit / empty = all. Else exact: `Paid` \| `Partial` \| `Pending` \| `Overdue` |
| Department select | `department` | omit / empty / `All Departments` = all. Else exact department label |
| Search box (`Search Invoice ID...`) | `q` | matches `invoiceNo` **and** `patientName` (frontend already searches both) |

Date range mapping:

| UI label | `range` | Meaning (clinic TZ) |
|---|---|---|
| Last 30 Days | `30d` | issued date ≥ today − 30 days (default) |
| Last 7 Days | `7d` | issued date ≥ today − 7 days |
| This Month | `month` | issued date in current calendar month |
| Custom Range... | `custom` | `from` / `to` inclusive |

Department options the filter already lists (send these exact labels):

`Cardiology`, `Orthopedics`, `General Practice`

Also used elsewhere in the clinic (accept these too):

`Neurology`, `Pediatrics`, `Laboratory`, `Pharmacy`, `Triage`

### 0.4 Invoice table columns (exactly these)

| Column | Frontend field | Type | Example |
|---|---|---|---|
| Invoice ID | `invoiceNo` | string | `INV-2023-1042` |
| Patient Name | `patientName` | string | `Sarah Jenkins` |
| Date | `date` | display string | `Oct 24, 2023` |
| Amount | `amount` | number | `450` (shown as `$450.00`) |
| Status | `status` | enum | `Paid` |
| Actions | derived from `status` + `balance` | — | see 0.5 |

Row key: `id`. Invoice ID is a button that opens the detail modal.

`Overdue` rows: frontend can tint the date in error red. Backend does not need a flag; frontend uses `status === "Overdue"`.

### 0.5 Row actions the UI actually renders

| Condition | Control | API |
|---|---|---|
| always | **View** (eye) | `GET /billing/invoices/:id` then open modal |
| `balance > 0` (`Partial` / `Pending` / `Overdue`) | **Take payment** (card icon) | opens payment form → `POST /billing/invoices/:id/payments` |
| `balance === 0` (`Paid`) | **Print** | frontend prints the detail; no extra API required |
| `status === "Overdue"` (design) | **Send Reminder** | `POST /billing/invoices/:id/remind` |

### 0.6 Pagination footer

```
Showing {start} to {end} of {total} results
```

Design sample: `Showing 1 to 10 of 245 entries`.

| Field | Default |
|---|---|
| `page` | `1` |
| `pageSize` | `10` |
| `pageCount` | `ceil(total / pageSize)` |
| `total` | filtered count |

Sort default: `date:desc` (newest invoice first). Optional `sort=invoiceNo:asc|date:asc|amount:desc|status:asc`.

### 0.7 Quick Actions (right column)

| Button | API |
|---|---|
| **Create New Invoice** | `POST /billing/invoices` (catalog from `GET /billing/services`) |
| **Process Refund** | `POST /billing/invoices/:id/refunds` |
| **Generate Statement** | `GET /billing/statements?patientId=&from=&to=` |

### 0.8 Recent Activity (right column)

Not hardcoded. Comes from `GET /billing/activity`.

Design sample rows:

| Type shown | Line 1 | Line 2 |
|---|---|---|
| Payment Received | `Payment Received - $450.00` | `Sarah Jenkins • 10 mins ago` |
| Invoice Created | `Invoice Created - INV-2023-1044` | `James Wilson • 1 hr ago` |

### 0.9 Invoice detail modal (opens on View / Invoice ID click)

| UI label | Data field | Type | Example |
|---|---|---|---|
| Title | `invoiceNo` | string | `Invoice INV-2023-1042` |
| Subtitle | `patientName` • `date` | string | `Sarah Jenkins • Oct 24, 2023` |
| Line item name | `items[].description` | string | `Cardiology Consultation` |
| Qty | `items[].quantity` | number | `1` |
| Line total | `items[].total` | number | `150` |
| Charged | `amount` | number | `450` |
| Received | `paidAmount` | number | `450` |
| Balance | `balance` | number | `0` |
| Receipt (when paid) | latest payment `receiptNo` | string | `RCT-88421` |

Payment form (when `balance > 0`):

| UI | Request field |
|---|---|
| Payment amount (defaults to remaining `balance`) | `amount` |
| Record payment | `POST /billing/invoices/:id/payments` |

Success toast: `Payment recorded. Receipt generated.`

`unitPrice` is on each item even though the modal currently shows only description / qty / total. **Return it** so Create Invoice and print layouts can use it.

### 0.10 Patient chart — Billing tab (`/patients/:id`)

Same invoice objects, filtered by `patientId`. Display line:

`{invoiceNo} • ${amount} • {status}`

Use `GET /api/v1/patients/:patientId/invoices` (or list with `?patientId=`).

---

## 1. Invoice / Payment / Refund / Activity shapes (source of truth)

Return **camelCase**. Do not send snake_case unless you also send the camelCase key.

```ts
type InvoiceStatus = "Paid" | "Partial" | "Pending" | "Overdue";
type PaymentMethod = "Cash" | "Card" | "Insurance" | "Mobile Money";
type BillingActivityType =
  | "PaymentReceived"
  | "InvoiceCreated"
  | "RefundProcessed"
  | "ReminderSent";

interface InvoiceItem {
  description: string;   // "Cardiology Consultation"
  quantity: number;      // 1
  unitPrice: number;     // 150
  total: number;         // quantity * unitPrice  (backend computes)
}

interface Invoice {
  id: string;            // PK as string
  invoiceNo: string;     // INV-YYYY-####
  patientId: string;     // same id as Patients API
  patientName: string;   // snapshot of full name
  date: string;          // display date shown in the table: "Oct 24, 2023"
  issuedAt: string;      // ISO datetime for filter/sort: "2023-10-24T00:00:00.000Z"
  dueDate: string;       // ISO date "2023-11-07" — used to mark Overdue
  amount: number;        // charged total (sum of item.total)
  paidAmount: number;    // sum of payments minus refunds
  balance: number;       // amount - paidAmount  (never negative)
  status: InvoiceStatus;
  department: string;    // exact department label, not an id
  items: InvoiceItem[];  // always present on list AND detail
  receiptNo?: string | null;  // latest receipt when paid, e.g. "RCT-88421"
}

interface Payment {
  id: string;
  invoiceId: string;
  invoiceNo: string;
  patientName: string;
  amount: number;
  method: PaymentMethod;
  receivedAt: string;    // ISO
  cashier: string;       // display name of logged-in cashier
  receiptNo: string;     // RCT-#####
}

interface Refund {
  id: string;
  invoiceId: string;
  invoiceNo: string;
  patientName: string;
  amount: number;
  reason: string;
  processedAt: string;   // ISO
  processedBy: string;   // cashier display name
}

interface BillingActivity {
  id: string;
  type: BillingActivityType;
  title: string;         // "Payment Received" | "Invoice Created" | ...
  amount?: number;       // for payments/refunds
  invoiceNo?: string;    // for invoice created
  patientName: string;
  occurredAt: string;    // ISO
  relativeTime: string;  // "10 mins ago" (clinic TZ, computed on read)
}

interface BillingService {
  id: string;            // "svc-consult-cardio"
  code: string;          // "CONS-CARD"
  name: string;          // "Cardiology Consultation"
  department: string;    // "Cardiology"
  unitPrice: number;     // 150
  isActive: boolean;
}
```

`patientId` is a string. No nested patient object on the invoice list.  
`items` **must** be on list rows (the modal uses the selected list row; a detail GET is the fallback).  
`balance` is computed server-side. Do not trust a client-sent balance.  
JSON keys are camelCase.

### 1.1 Field rules

| Field | Required | Type | Rules |
|---|---|---|---|
| `id` | yes | string | Unique. Frontend keys rows with this. |
| `invoiceNo` | yes | string | Unique. Format `INV-{year}-{4+ digit seq}` e.g. `INV-2023-1042`. Generate on create. |
| `patientId` | yes | string | Same id as Patients API (`"1"`). |
| `patientName` | yes | string | Snapshot at invoice time (`firstName + lastName` / `fullName`). |
| `date` | yes | string | **Display** in clinic TZ: `MMM D, YYYY` (e.g. `Oct 24, 2023`). Table prints this as-is. |
| `issuedAt` | yes | ISO | Instant used for `range` / `from` / `to` / sort. |
| `dueDate` | yes | `YYYY-MM-DD` | Default = issued date + **14 days**. If `balance > 0` and `dueDate < today` → status `Overdue`. |
| `amount` | yes | number | Sum of `items[].total`. 2 decimal money. |
| `paidAmount` | yes | number | Sum of payments − sum of refunds. |
| `balance` | yes | number | `max(0, amount - paidAmount)`. |
| `status` | yes | enum | Exact strings in 1.2. Recalculate on every payment/refund/nightly job. |
| `department` | yes | string | Display name, not numeric id. |
| `items` | yes | array | At least one item. `total = quantity * unitPrice`. |
| `receiptNo` | no | string \| null | Set when at least one payment exists; show in modal when `balance === 0`. |

Password, nested patient, or staff objects are not required on this page. Keep the invoice flat.

### 1.2 Status enum (`InvoiceStatus`) — exact strings

```
Paid | Partial | Pending | Overdue
```

Spelling is strict. Do not send `paid`, `PAID`, `Partially Paid`, or `Unpaid`.

| Status | Meaning | Badge tone (frontend) |
|---|---|---|
| `Paid` | `balance === 0` | success (green) |
| `Partial` | `0 < paidAmount < amount` and not past `dueDate` | progress (blue) |
| `Pending` | `paidAmount === 0` and not past `dueDate` | neutral (grey) |
| `Overdue` | `balance > 0` and `dueDate < today` (clinic TZ) | danger (red) |

A partial invoice that passes `dueDate` becomes `Overdue` (still shows remaining balance; Take payment stays available).

### 1.3 Payment method enum — exact strings

```
Cash | Card | Insurance | Mobile Money
```

`Mobile Money` has a space. Do not send `mobile_money` or `MobileMoney`.

### 1.4 Invoice number and receipt number

| Kind | Pattern | Examples |
|---|---|---|
| Invoice | `INV-{YYYY}-{seq}` | `INV-2023-1042`, `INV-2023-1044` |
| Receipt | `RCT-{seq}` | `RCT-88421` |

`seq` is clinic-wide, zero-padded, never reused.

---

## 2. Suggested backend tables

If the current tables are missing columns, add them so GET payloads can be built without frontend mapping.

```
invoices
  id              PK (uuid/int, returned as string)  → id
  invoice_no      varchar unique                     → invoiceNo
  patient_id      FK patients                        → patientId (stringify)
  patient_name    varchar                            → patientName (denormalized snapshot)
  issued_at       timestamptz                        → issuedAt
  due_date        date                               → dueDate
  amount          numeric(12,2)                      → amount
  paid_amount     numeric(12,2)                      → paidAmount
  department      varchar                            → department
  status          enum                               → status  (or compute on read)
  created_by      FK users
  created_at      timestamptz
  clinic_id       FK (if multi-clinic)

invoice_items
  id              PK
  invoice_id      FK invoices
  description     varchar                            → items[].description
  quantity        integer                            → items[].quantity
  unit_price      numeric(12,2)                      → items[].unitPrice
  total           numeric(12,2)                      → items[].total

payments
  id              PK                                 → id
  invoice_id      FK invoices                        → invoiceId
  amount          numeric(12,2)                      → amount
  method          enum                               → method
  received_at     timestamptz                        → receivedAt
  cashier_user_id FK users
  cashier_name    varchar                            → cashier
  receipt_no      varchar unique                     → receiptNo

refunds
  id              PK
  invoice_id      FK invoices
  amount          numeric(12,2)
  reason          varchar
  processed_at    timestamptz
  processed_by    FK users

billing_services          -- charge catalog for Create Invoice
  id              PK (public id string ok)
  code            varchar unique
  name            varchar                            → name / invoice item description
  department      varchar
  unit_price      numeric(12,2)
  is_active       boolean

billing_activity          -- optional; can also be derived from payments + invoices
  id              PK
  type            varchar
  invoice_id      FK null
  payment_id      FK null
  patient_name    varchar
  amount          numeric null
  invoice_no      varchar null
  occurred_at     timestamptz
```

Computed (do **not** store stale copies unless you also recompute on write):

```
balance     = amount - paid_amount
date        = issued_at formatted in Africa/Addis_Ababa as "MMM D, YYYY"
status      = Paid if balance == 0
              else Overdue if due_date < today
              else Partial if paid_amount > 0
              else Pending
relativeTime = humanize(now - occurred_at)   // "10 mins ago", "1 hr ago"
```

`paid_amount` = `SUM(payments.amount) - SUM(refunds.amount)` for that invoice. Recalculate inside the payment/refund transaction.

---

## 3. Status machine (backend must enforce)

```
create invoice          → Pending   (paidAmount = 0, balance = amount)
payment (partial)       → Partial
payment (covers balance)→ Paid
partial + past dueDate  → Overdue
pending + past dueDate  → Overdue
refund on Paid          → Partial or Pending (if paidAmount returns to 0)
refund on Partial       → Partial or Pending
Paid                    → no further payments (409)
balance == 0            → no refund larger than paidAmount (400)
```

Nightly (or on every GET): flip `Pending`/`Partial` → `Overdue` when `dueDate < today`.

---

## 4. Endpoints

All JSON. All authenticated. Frontend unwraps `response.data`.

---

### 4.1 Stats — `GET /api/v1/billing/stats`

**Permission:** `billing:view`

No query params. Clinic TZ for “today” and “YTD”.

```json
{
  "success": true,
  "data": {
    "totalRevenueYtd": 1245000,
    "outstandingBalances": 42350.5,
    "todaysCollections": 5120
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

| Card | Field |
|---|---|
| Total Revenue (YTD) | `totalRevenueYtd` |
| Outstanding Balances | `outstandingBalances` |
| Today's Collections | `todaysCollections` |

Optional extras (safe to add; frontend ignores unknown keys):

```json
{
  "revenueTrendPercent": 8.4,
  "revenueTrendUp": true
}
```

Dashboard `GET /api/v1/dashboard/summary` should keep `revenue` in sync with `todaysCollections`.

---

### 4.2 List invoices — `GET /api/v1/billing/invoices`

**Permission:** `billing:view`

Used by: Billing page load, filter change, pagination, search.

**Query**

| Param | Default | Rule |
|---|---|---|
| `q` | — | search `invoiceNo`, `patientName` (case-insensitive contains) |
| `status` | all | exact `Paid` \| `Partial` \| `Pending` \| `Overdue` |
| `department` | all | exact department label |
| `range` | `30d` | `30d` \| `7d` \| `month` \| `custom` |
| `from` | — | `YYYY-MM-DD`, required if `range=custom` |
| `to` | — | `YYYY-MM-DD`, required if `range=custom` |
| `patientId` | — | string; Patient chart Billing tab |
| `sort` | `date:desc` | `invoiceNo:asc`, `date:asc`, `amount:desc`, `status:asc` |
| `page` | `1` | 1-based |
| `pageSize` | `10` | design page size |

Each list item is a **full `Invoice` including `items`** (the detail modal uses list data first).

**Success 200**

```json
{
  "success": true,
  "data": [
    {
      "id": "inv-1042",
      "invoiceNo": "INV-2023-1042",
      "patientId": "3",
      "patientName": "Sarah Jenkins",
      "date": "Oct 24, 2023",
      "issuedAt": "2023-10-24T08:00:00.000Z",
      "dueDate": "2023-11-07",
      "amount": 450,
      "paidAmount": 450,
      "balance": 0,
      "status": "Paid",
      "department": "Cardiology",
      "receiptNo": "RCT-88421",
      "items": [
        {
          "description": "Cardiology Consultation",
          "quantity": 1,
          "unitPrice": 150,
          "total": 150
        },
        {
          "description": "ECG",
          "quantity": 1,
          "unitPrice": 300,
          "total": 300
        }
      ]
    }
  ],
  "total": 245,
  "page": 1,
  "pageSize": 10,
  "pageCount": 25,
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

Frontend `fetchApi` already maps this envelope (`data` + `total` / `page` / `pageSize` / `pageCount`).

---

### 4.3 Get one — `GET /api/v1/billing/invoices/:id`

**Permission:** `billing:view`

`:id` may be the primary key (`inv-1042`) **or** `invoiceNo` (`INV-2023-1042`).

**Success 200** — `data` is one `Invoice` (same shape as a list row). Optionally include `payments[]` on detail:

```json
{
  "success": true,
  "data": {
    "id": "inv-1042",
    "invoiceNo": "INV-2023-1042",
    "patientId": "3",
    "patientName": "Sarah Jenkins",
    "date": "Oct 24, 2023",
    "issuedAt": "2023-10-24T08:00:00.000Z",
    "dueDate": "2023-11-07",
    "amount": 450,
    "paidAmount": 450,
    "balance": 0,
    "status": "Paid",
    "department": "Cardiology",
    "receiptNo": "RCT-88421",
    "items": [
      {
        "description": "Cardiology Consultation",
        "quantity": 1,
        "unitPrice": 150,
        "total": 150
      },
      {
        "description": "ECG",
        "quantity": 1,
        "unitPrice": 300,
        "total": 300
      }
    ],
    "payments": [
      {
        "id": "pay-1",
        "invoiceId": "inv-1042",
        "invoiceNo": "INV-2023-1042",
        "patientName": "Sarah Jenkins",
        "amount": 450,
        "method": "Card",
        "receivedAt": "2023-10-24T09:10:00.000Z",
        "cashier": "Cashier",
        "receiptNo": "RCT-88421"
      }
    ]
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

**404**

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Invoice not found",
  "errors": "Not Found",
  "timestamp": "2026-08-19T00:00:00.000Z",
  "path": "/api/v1/billing/invoices/inv-1042"
}
```

---

### 4.4 Charge catalog — `GET /api/v1/billing/services`

**Permission:** `billing:view` or `billing:manage`

Used by Create New Invoice (line-item picker). Query: `q`, `department`.

```json
{
  "success": true,
  "data": [
    {
      "id": "svc-consult-cardio",
      "code": "CONS-CARD",
      "name": "Cardiology Consultation",
      "department": "Cardiology",
      "unitPrice": 150,
      "isActive": true
    }
  ],
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

Return only `isActive: true` by default.

---

### 4.5 Create invoice — `POST /api/v1/billing/invoices`

**Permission:** `billing:manage`

Quick Action **Create New Invoice**.

```json
{
  "patientId": "4",
  "department": "General Practice",
  "items": [
    {
      "serviceId": "svc-consult-gp",
      "description": "GP Consultation",
      "quantity": 1,
      "unitPrice": 85
    }
  ]
}
```

| Field | Type | Required |
|---|---|---|
| `patientId` | string | yes |
| `department` | string | yes |
| `items` | array, min 1 | yes |
| `items[].serviceId` | string | no (if description + unitPrice sent) |
| `items[].description` | string | yes |
| `items[].quantity` | number ≥ 1 | yes |
| `items[].unitPrice` | number ≥ 0 | yes (or copy from catalog via `serviceId`) |

Backend must:

1. Copy `patientName` from the patient record.
2. Generate `invoiceNo` (`INV-{year}-{seq}`).
3. Set `issuedAt` = now, `date` = formatted clinic date, `dueDate` = today + 14 days.
4. Compute each `items[].total = quantity * unitPrice`.
5. Set `amount` = sum of totals, `paidAmount` = 0, `balance` = amount, `status` = `Pending`.
6. Write an `InvoiceCreated` activity row.

**Success 201** — `data` is the created `Invoice`.

| Case | HTTP | message |
|---|---|---|
| Patient not found | 404 | `Patient not found` |
| Empty items | 400 | `At least one invoice item is required` |
| Invalid quantity / price | 400 | `Invalid invoice item` |
| Not cashier / no manage | 403 | `Forbidden` |

---

### 4.6 Record payment — `POST /api/v1/billing/invoices/:id/payments`

**Permission:** `billing:manage`

Modal **Record payment** / row **Take payment**. Amount input defaults to remaining `balance`.

```json
{
  "amount": 800,
  "method": "Cash"
}
```

| Field | Type | Required |
|---|---|---|
| `amount` | number > 0 | yes |
| `method` | `Cash` \| `Card` \| `Insurance` \| `Mobile Money` | yes (default `Cash` if omitted) |

Backend must (one transaction):

1. Reject if invoice missing (404) or `balance === 0` (409).
2. Reject if `amount > balance` (400).
3. Insert `payments` row; generate `receiptNo` (`RCT-#####`).
4. `cashier` = current user’s display name.
5. Recompute `paidAmount`, `balance`, `status`.
6. Write `PaymentReceived` activity.
7. Return the **updated Invoice** plus the new payment (so the modal can show `receiptNo`).

**Success 200**

```json
{
  "success": true,
  "data": {
    "invoice": { "...full Invoice...": true },
    "payment": {
      "id": "pay-9",
      "invoiceId": "inv-1043",
      "invoiceNo": "INV-2023-1043",
      "patientName": "Robert Chen",
      "amount": 800,
      "method": "Cash",
      "receivedAt": "2026-08-19T07:12:00.000Z",
      "cashier": "Cashier",
      "receiptNo": "RCT-88422"
    }
  },
  "timestamp": "2026-08-19T07:12:00.123Z"
}
```

If easier, returning only the updated `Invoice` (with `receiptNo` set) is also acceptable — frontend will reload the list.

| Case | HTTP | message |
|---|---|---|
| Invoice not found | 404 | `Invoice not found` |
| Already paid | 409 | `Invoice is already paid` |
| Amount exceeds balance | 400 | `Amount exceeds outstanding balance` |
| Amount ≤ 0 | 400 | `Amount must be greater than 0` |
| Invalid method | 400 | `Invalid payment method` |

---

### 4.7 Process refund — `POST /api/v1/billing/invoices/:id/refunds`

**Permission:** `billing:manage`

Quick Action **Process Refund**.

```json
{
  "amount": 50,
  "reason": "Duplicate charge"
}
```

| Field | Type | Required |
|---|---|---|
| `amount` | number > 0 | yes |
| `reason` | string | yes |

Cannot refund more than `paidAmount`. After refund, recompute `paidAmount` / `balance` / `status`. Write `RefundProcessed` activity.

**Success 200** — `data` is the updated `Invoice`.

| Case | HTTP | message |
|---|---|---|
| Invoice not found | 404 | `Invoice not found` |
| No payments to refund | 409 | `No payments to refund` |
| Amount > paidAmount | 400 | `Refund exceeds amount paid` |
| Missing reason | 400 | `Reason is required` |

---

### 4.8 Send reminder — `POST /api/v1/billing/invoices/:id/remind`

**Permission:** `billing:manage`

Row action on `Overdue` invoices (design: notifications icon).

Empty body `{}`. Backend records a reminder (activity `ReminderSent`) and may send SMS/email later. Frontend only needs success.

**Success 200**

```json
{
  "success": true,
  "data": {
    "id": "inv-1021",
    "invoiceNo": "INV-2023-1021",
    "remindedAt": "2026-08-19T07:20:00.000Z"
  },
  "timestamp": "2026-08-19T07:20:00.123Z"
}
```

| Case | HTTP | message |
|---|---|---|
| Invoice not found | 404 | `Invoice not found` |
| Not overdue / already paid | 409 | `Reminder is only allowed for overdue invoices` |

---

### 4.9 Recent activity — `GET /api/v1/billing/activity`

**Permission:** `billing:view`

Right-column feed. Newest first. Default `limit=10`.

Query: `limit` (default 10), `page` (optional).

```json
{
  "success": true,
  "data": [
    {
      "id": "act-1",
      "type": "PaymentReceived",
      "title": "Payment Received",
      "amount": 450,
      "invoiceNo": "INV-2023-1042",
      "patientName": "Sarah Jenkins",
      "occurredAt": "2026-08-19T07:02:00.000Z",
      "relativeTime": "10 mins ago"
    },
    {
      "id": "act-2",
      "type": "InvoiceCreated",
      "title": "Invoice Created",
      "invoiceNo": "INV-2023-1044",
      "patientName": "James Wilson",
      "occurredAt": "2026-08-19T06:12:00.000Z",
      "relativeTime": "1 hr ago"
    }
  ],
  "timestamp": "2026-08-19T07:12:00.000Z"
}
```

`relativeTime` is computed on read in clinic TZ (`10 mins ago`, `1 hr ago`, `Yesterday`). Frontend can also format `occurredAt` if `relativeTime` is omitted — prefer sending it.

Activity `type` → UI:

| `type` | Title | Extra on line 1 |
|---|---|---|
| `PaymentReceived` | Payment Received | `- $450.00` (`amount`) |
| `InvoiceCreated` | Invoice Created | `- INV-2023-1044` (`invoiceNo`) |
| `RefundProcessed` | Refund Processed | `- $50.00` |
| `ReminderSent` | Reminder Sent | `- INV-2023-1021` |

---

### 4.10 Patient invoices — `GET /api/v1/patients/:patientId/invoices`

**Permission:** `billing:view` or `patients:view`

Patient profile **Billing** tab. Same `Invoice` objects, no pagination required (or `pageSize=50`).

Alternatively the list endpoint with `?patientId=` is enough — pick one and keep it.

---

### 4.11 Generate statement — `GET /api/v1/billing/statements`

**Permission:** `billing:manage`

Quick Action **Generate Statement**. Patient account statement for a date range.

| Param | Required |
|---|---|
| `patientId` | yes |
| `from` | yes (`YYYY-MM-DD`) |
| `to` | yes (`YYYY-MM-DD`) |
| `format` | no (`json` default, or `pdf`) |

**Success 200 (json)**

```json
{
  "success": true,
  "data": {
    "patientId": "3",
    "patientName": "Sarah Jenkins",
    "from": "2023-10-01",
    "to": "2023-10-31",
    "invoices": [],
    "totalCharged": 450,
    "totalPaid": 450,
    "balance": 0
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

`format=pdf` may return `application/pdf` instead of the JSON envelope.

---

### 4.12 Export report — `GET /api/v1/billing/export`

**Permission:** `billing:view`

Header **Export Report**. Same filters as the list (`q`, `status`, `department`, `range`, `from`, `to`).

| Param | Default |
|---|---|
| `format` | `csv` (`csv` \| `xlsx`) |

Response: file download (`text/csv` or spreadsheet). Columns must match the table:

`Invoice ID, Patient Name, Date, Amount, Status, Department, Paid Amount, Balance`

---

### 4.13 Auto-create from clinical modules (backend-owned, no Billing UI)

When OPD completes a visit, or lab/pharmacy charges exist, backend **may** insert an invoice so Billing is not empty. Same `Invoice` shape.

Suggested line sources:

| Source | Item `description` | `department` |
|---|---|---|
| OPD consult complete | `{department} Consultation` | visit department |
| Lab order | test name(s) | `Laboratory` |
| Pharmacy dispense | medicine name + qty | `Pharmacy` |

Do not block OPD `complete` on billing. Create the invoice asynchronously or in the same transaction; status starts `Pending`.

OPD copy already says the patient can proceed to lab, pharmacy, or billing after the visit is marked complete.

---

## 5. Seed invoices (QA must see rows on `/billing`)

Match the design table so every status and action can be tested. Use these **exact** `invoiceNo` / names / amounts / statuses.

| invoiceNo | id | patientName | patientId | date | amount | paidAmount | balance | status | department |
|---|---|---|---|---|---|---|---|---|---|
| `INV-2023-1042` | `inv-1042` | Sarah Jenkins | `3` | Oct 24, 2023 | 450 | 450 | 0 | Paid | Cardiology |
| `INV-2023-1043` | `inv-1043` | Robert Chen | `2` | Oct 24, 2023 | 1200 | 400 | 800 | Partial | Cardiology |
| `INV-2023-1021` | `inv-1021` | Maria Garcia | `6` | Oct 12, 2023 | 150 | 0 | 150 | Overdue | Orthopedics |
| `INV-2023-1044` | `inv-1044` | James Wilson | `4` | Oct 25, 2023 | 85 | 0 | 85 | Pending | General Practice |

### 5.1 Seed line items (so the modal is not empty)

**INV-2023-1042** (Paid, receipt `RCT-88421`)

| description | qty | unitPrice | total |
|---|---|---|---|
| Cardiology Consultation | 1 | 150 | 150 |
| ECG | 1 | 300 | 300 |

Payment: `450`, method `Card`, cashier `Cashier`, `receiptNo` `RCT-88421`.

**INV-2023-1043** (Partial — Take payment visible)

| description | qty | unitPrice | total |
|---|---|---|---|
| Cardiology Consultation | 1 | 200 | 200 |
| Stress Test | 1 | 1000 | 1000 |

Payment: `400`, method `Cash`, receipt `RCT-88420`.

**INV-2023-1021** (Overdue — Send Reminder visible). `dueDate` = `2023-10-26` (already past).

| description | qty | unitPrice | total |
|---|---|---|---|
| Orthopedics Consultation | 1 | 150 | 150 |

No payments.

**INV-2023-1044** (Pending — Take payment visible)

| description | qty | unitPrice | total |
|---|---|---|---|
| GP Consultation | 1 | 85 | 85 |

No payments.

### 5.2 Seed activity (right column)

| type | title extra | patientName | relativeTime |
|---|---|---|---|
| `PaymentReceived` | `$450.00` | Sarah Jenkins | `10 mins ago` |
| `InvoiceCreated` | `INV-2023-1044` | James Wilson | `1 hr ago` |

### 5.3 Seed catalog (`GET /billing/services`)

| id | code | name | department | unitPrice |
|---|---|---|---|---|
| `svc-consult-cardio` | `CONS-CARD` | Cardiology Consultation | Cardiology | 150 |
| `svc-ecg` | `ECG` | ECG | Cardiology | 300 |
| `svc-stress` | `STRESS` | Stress Test | Cardiology | 1000 |
| `svc-consult-ortho` | `CONS-ORTH` | Orthopedics Consultation | Orthopedics | 150 |
| `svc-consult-gp` | `CONS-GP` | GP Consultation | General Practice | 85 |

KPI cards: compute from **all** invoices/payments. With only these 4 seeds, outstanding = `800 + 150 + 85 = 1035` and YTD/today equal the seeded payments. That is correct. The design numbers `$1,245,000` / `$42,350.50` / `$5,120` are mock art — **do not hardcode them** on the frontend once the stats endpoint exists. Extra seed rows are optional if product wants those card values in demo.

Pagination design showed `245` total; a small seed (`4+`) is enough for QA.

---

## 6. Seed cashier

| Field | Value |
|---|---|
| Username | `cashier` |
| Password | `Admin@123` |
| roleName | `cashier` |
| Title | `Cashier` |
| Department | `Billing` |
| Status | `Active` |
| Employee ID | `EMP-005` |
| Email | `cashier@democlinic.local` |
| Permissions | `dashboard:view`, `patients:view`, `billing:view`, `billing:manage`, `notifications:view` |

System Admin (`admin` / `Admin@123`) bypasses checks and can also open `/billing`.

---

## 7. Frontend mapping (no aliases needed if you follow this doc)

| UI | Backend key |
|---|---|
| Invoice ID | `invoiceNo` |
| Patient Name | `patientName` |
| Date | `date` |
| Amount | `amount` |
| Status badge | `status` |
| View / pay target | `id` |
| Line item | `items[].description` |
| Qty | `items[].quantity` |
| Line total | `items[].total` |
| Charged | `amount` |
| Received | `paidAmount` |
| Balance | `balance` |
| Receipt | `receiptNo` |
| Total Revenue (YTD) | `stats.totalRevenueYtd` |
| Outstanding Balances | `stats.outstandingBalances` |
| Today's Collections | `stats.todaysCollections` |
| Recent Activity | `activity[]` |
| Showing x to y of z | `page`, `pageSize`, `total` |

---

## 8. Error envelope (all Billing routes)

Same as login / lab:

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Amount exceeds outstanding balance",
  "errors": "Bad Request",
  "timestamp": "2026-08-19T00:00:00.000Z",
  "path": "/api/v1/billing/invoices/inv-1043/payments"
}
```

Frontend toasts `message`.

| HTTP | When |
|---|---|
| 401 | missing / expired token |
| 403 | no `billing:view` / `billing:manage` |
| 404 | invoice / patient not found |
| 409 | illegal status transition (already paid, reminder on paid, etc.) |
| 400 | validation |

---

## 9. What is **not** on the Billing page (do not require for v1)

- Insurance claim workflow UI (method `Insurance` on a payment is enough)
- Split tender across two methods in one click (send two payment POSTs)
- Tax / VAT line
- Discount field
- Multi-currency (clinic setting is `ETB`; UI currently formats USD — **return numbers only**)
- Credit notes as a separate document type (use Refund)
- Recurring invoices
- Online payment gateway

---

## 10. Current frontend status (so backend knows what will be wired)

| Piece | Now | After this contract |
|---|---|---|
| `src/app/(clinic)/billing/page.tsx` | mock `billingService.invoices()`; empty `mock-db` arrays; KPI fallbacks `1245000` / `42350.5` / `5120`; hardcoded activity; payment is toast-only | `fetchApi` to the URLs above |
| Types | `Invoice`, `InvoiceItem`, `Payment`, `Refund` in `src/types/index.ts` | keep these names |
| Permission | menu `billing.view` (frontend also accepts `billing:view`) | JWT colon form |

Backend can ship the endpoints and seed first. Frontend will switch `billing.service.ts` from mock to `GET /billing/invoices` + `GET /billing/stats` + payment POST without renaming fields.
