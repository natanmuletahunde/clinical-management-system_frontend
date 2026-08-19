# Pharmacy Module — Frontend Integration Contract

This is the **frontend source of truth** for the Pharmacy page (`/pharmacy`). Backend matches these request/response shapes. If a table is missing a column, **update the table and the API** so the JSON below is returned. Do not rename keys for the frontend.

Same conventions as [LOGIN_BACKEND_INTEGRATION.md](./LOGIN_BACKEND_INTEGRATION.md) and [LAB_BACKEND_INTEGRATION.md](./LAB_BACKEND_INTEGRATION.md).

**Frontend route:** `/pharmacy` (sidebar label: **Pharmacy**)  
**Base URL:** `/api/v1`  
**Auth:** `Authorization: Bearer <accessToken>` on every call  
**Envelope:** `{ success, data, timestamp }` — frontend reads `response.data`  
**IDs:** strings (same as login user `id`, e.g. `"1"`)  
**JSON:** camelCase (`patientName`, not `patient_name`)  
**Date/time:** ISO 8601 in storage (`prescribedAt`, `dispensedAt`). Clinic TZ is `Africa/Addis_Ababa`.  
**Permissions:** `pharmacy:view` (list / detail / stats / alerts / catalog) · `pharmacy:dispense` (dispense item, complete Rx, save pharmacist note)

Role that uses this page: `pharmacist` (frontend `PHARMACIST`). Doctors have `pharmacy:view` only (read). System Admin bypasses checks.

Frontend env: `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`

Related contracts:

- Prescriptions are **created in OPD** — [OPD_BACKEND_INTEGRATION.md](./OPD_BACKEND_INTEGRATION.md) §9
- After a prescription is ready to dispense, create a **Pharmacy queue ticket** — [QUEUE_BACKEND_INTEGRATION.md](./QUEUE_BACKEND_INTEGRATION.md)

---

## Backend confirmation checklist

| Item | Backend must provide |
|---|---|
| List URL | `GET /api/v1/pharmacy/prescriptions` |
| Detail URL | `GET /api/v1/pharmacy/prescriptions/:id` |
| Stats URL | `GET /api/v1/pharmacy/stats` |
| Inventory alerts URL | `GET /api/v1/pharmacy/alerts` |
| Medicine catalog URL | `GET /api/v1/pharmacy/medicines?q=` (already used by OPD) |
| Dispense one item | `POST /api/v1/pharmacy/prescriptions/:id/dispense` |
| Mark all dispensed | `POST /api/v1/pharmacy/prescriptions/:id/complete` |
| Save pharmacist note | `PATCH /api/v1/pharmacy/prescriptions/:id/note` |
| Create from OPD | `POST /api/v1/opd/consultations/:id/prescriptions` |
| Envelope | `{ success, data, timestamp }` |
| IDs | strings |
| Status strings | exact Title Case: `Pending` \| `Authorized` \| `Dispensing` \| `Dispensed` |
| Priority strings | exact: `High Priority` \| `Standard` |
| Gender strings | `Male` \| `Female` \| `Other` |
| Permissions | `pharmacy:view`, `pharmacy:dispense` (colon form in JWT) |
| Seed pharmacist | `pharmacist` / `Admin@123` |

---

## Section 0 — What the Pharmacy page shows (full UI inventory)

The page is a **40 / 60** split (4 + 8 columns). Left = queue. Right = selected prescription.

### Left panel — Pharmacy Queue

| UI label | Data field | Type | Example |
|---|---|---|---|
| Title | static | — | `Pharmacy Queue` |
| Pending badge | count of rows where `status !== "Dispensed"` | number | `8 Pending` |
| Tab **Active (n)** | same count as pending badge | number | `Active (8)` |
| Tab **Dispensed (n)** | count of rows where `status === "Dispensed"` | number | `Dispensed (24)` |
| Patient name | `patientName` | string | `"Marcus Johnson"` |
| Priority badge | `priority` | `"High Priority"` \| `"Standard"` | `"High Priority"` |
| Second line | `` `${mrn} • ${prescribedBy}` `` | string | `"MRN-2026-0002 • Dr. Emily Aris"` |
| Medication count | `items.length` | number | `3 Medications` |

**Active tab** shows every prescription whose `status` is `Pending`, `Authorized`, or `Dispensing`.  
**Dispensed tab** shows only `status === "Dispensed"`.

If billing is enforced: new OPD prescriptions start as `Pending` and **appear in Pharmacy Active only after they become `Authorized`** (paid / waived). Until then they stay out of the pharmacist queue. The frontend still treats any non-`Dispensed` row it receives as Active, so **filter on the backend**.

Priority badge color:

| `priority` | Badge tone |
|---|---|
| `High Priority` | red / danger |
| `Standard` | neutral |

Selecting a card loads that `Prescription` in the right panel (list item is enough; `GET .../:id` is used if the list is slim).

### Right panel — Patient header

| UI label | Data field | Type | Example |
|---|---|---|---|
| Avatar initials | computed from `patientName` | string | `"MJ"` |
| Full name | `patientName` | string | `"Marcus Johnson"` |
| Age | `age` | number | `45` |
| Gender | `gender` | `"Male"` \| `"Female"` \| `"Other"` | `"Male"` |
| DOB | `dateOfBirth` | `YYYY-MM-DD` | `"1978-12-05"` |
| Allergy warning (red) | `allergies[]` | string[] | `["Penicillin"]` |
| Prescribed By | `prescribedBy` | string | `"Dr. Emily Aris"` |
| Department (store; show next to prescriber if present) | `department` | string | `"Cardiology"` |
| Prescription date | `prescribedAt` | ISO datetime | `"2026-08-19T06:30:00.000Z"` |

Display line the frontend will render:

```
Age: {age} • {gender} • DOB: {dateOfBirth formatted MM/DD/YYYY}
Allergy: {allergies joined by ", "}     ← hide the line when allergies is empty
Prescribed By: {prescribedBy}
```

Empty `allergies` → no allergy row (treat as NKDA). Do **not** send `null`; send `[]`.

**Do not hardcode DOB.** The current UI placeholder `12/05/1978` is mock only. Backend must return `dateOfBirth` on every prescription.

### Prescription Details table

Columns (left → right):

| Column header | Data field | Type | Example |
|---|---|---|---|
| Medication | `items[].name` | string | `"Lisinopril 10mg"` |
| Dosage & Frequency | `items[].dosage` | string | `"1 Tab, PO, Daily"` |
| Duration | `items[].duration` | string | `"30 days"` |
| Stock | `items[].stock` + `items[].dispensed` | number + boolean | `142 in stock` or `Dispensed` |
| Action | Dispense button or check icon | — | see below |

Optional subtitles (return them; frontend can show under the main cell):

| Extra | Data field | Example |
|---|---|---|
| Form / strength under name | `items[].form`, `items[].strength` | `"Tablet"` / `"10mg"` |
| Instructions under dosage | `items[].instructions` | `"After meal (Morning)"` |
| Quantity next to duration | `items[].quantity` | `30` |

Stock badge rules (frontend):

| Condition | Badge text | Tone |
|---|---|---|
| `item.dispensed === true` | `Dispensed` | neutral |
| `item.stock < 20` | `{stock} in stock` | danger (red) |
| otherwise | `{stock} in stock` | success |

`stock` is **live on-hand quantity** for that medicine at read time (not the prescribed quantity). After a successful dispense, decrement stock and return the updated `Prescription`.

Action column:

| Condition | UI | API |
|---|---|---|
| `item.dispensed === false` | **Dispense** button | `POST .../dispense` with that item |
| `item.dispensed === true` | check icon, no button | — |

### Pharmacist Note + complete

| UI label | Data field | Type | Notes |
|---|---|---|---|
| Pharmacist Note textarea | `pharmacistNote` | string \| null | editable; save with complete or PATCH note |
| **Mark All Dispensed & Complete** | sets every item `dispensed: true`, `status: "Dispensed"` | — | `POST .../complete` |

### Department Inventory Alerts (bottom cards)

These are **not** hardcoded. Backend returns them from `GET /pharmacy/alerts` + `GET /pharmacy/stats`.

| Card | Source | Fields | Example |
|---|---|---|---|
| Low stock | `alerts.lowStock[0]` | `name`, `unitsRemaining` | `Atorvastatin 20mg` / `12 units remaining` |
| Expiring | `alerts.expiring[0]` | `name`, `expiryNote` | `Amoxicillin 500mg` / `Expiring in 30 days` |
| Today’s Dispense Rate | `stats.todayDispenseCount`, `stats.todayDispenseTrendPercent`, `stats.todayDispenseTrendUp` | number + % | `142` / `+12%` |
| View Full Inventory | link | — | `/inventory` (no extra API) |

### Actions that have no API (client-only)

| UI | Behavior |
|---|---|
| **Print Label** | Browser print of the selected prescription. No backend call for first integration. |
| Active / Dispensed tabs | Client filter on `status`. |
| Navbar search placeholder | `Search Patients or Prescriptions` — optional later; list `q=` is enough. |

---

## 1. Endpoints the frontend will call

All under `/api/v1`. All require Bearer token.

| Method | Path | Permission | Purpose |
|---|---|---|---|
| `GET` | `/pharmacy/stats` | `pharmacy:view` | Pending / dispensed counts + today’s dispense rate |
| `GET` | `/pharmacy/alerts` | `pharmacy:view` | Low-stock and expiring medicine cards |
| `GET` | `/pharmacy/prescriptions` | `pharmacy:view` | Pharmacy queue (full `Prescription` objects including `items`) |
| `GET` | `/pharmacy/prescriptions/:id` | `pharmacy:view` | One prescription (workspace) |
| `POST` | `/pharmacy/prescriptions/:id/dispense` | `pharmacy:dispense` | Dispense one item (or all if no item specified) |
| `POST` | `/pharmacy/prescriptions/:id/complete` | `pharmacy:dispense` | Mark every item dispensed and close the Rx |
| `PATCH` | `/pharmacy/prescriptions/:id/note` | `pharmacy:dispense` | Save pharmacist note without changing status |
| `GET` | `/pharmacy/medicines?q=` | `pharmacy:view` or `opd:view` | Medicine catalog (OPD search + stock on Pharmacy table) |
| `POST` | `/opd/consultations/:id/prescriptions` | `opd:manage` | Create Rx from OPD (already specified in OPD doc) |
| `GET` | `/opd/consultations/:id/prescriptions` | `opd:view` | List Rx on a visit (OPD tab) |

---

## 2. Stats — `GET /api/v1/pharmacy/stats`

**Permission:** `pharmacy:view`

```json
{
  "success": true,
  "data": {
    "pendingCount": 8,
    "dispensedCount": 24,
    "todayDispenseCount": 142,
    "todayDispenseTrendPercent": 12,
    "todayDispenseTrendUp": true
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

| Field | Meaning |
|---|---|
| `pendingCount` | Prescriptions with `status` in `Pending` \| `Authorized` \| `Dispensing` **that this pharmacy queue shows**. If billing is on, count `Authorized` + `Dispensing` only. |
| `dispensedCount` | `status === "Dispensed"` (today, or all-time for the Dispensed tab — see note) |
| `todayDispenseCount` | Number of **items** (not prescriptions) dispensed today in clinic TZ |
| `todayDispenseTrendPercent` | Absolute percent vs previous day |
| `todayDispenseTrendUp` | `true` if today ≥ yesterday |

**Tab counts:** frontend currently counts from the list payload. Stats is for the bottom “Today’s Dispense Rate” card and for Dashboard.

Dashboard `GET /api/v1/dashboard/summary` can reuse:

- `pharmacyDispensed` = `todayDispenseCount`
- `pharmacyLoad.dispensed` = dispensed today (prescriptions or items — pick **prescriptions completed today**)
- `pharmacyLoad.total` = pending + dispensed today (queue load)

---

## 3. Inventory alerts — `GET /api/v1/pharmacy/alerts`

**Permission:** `pharmacy:view`

```json
{
  "success": true,
  "data": {
    "lowStock": [
      {
        "medicineId": "2",
        "name": "Atorvastatin 20mg",
        "unitsRemaining": 12,
        "reorderPoint": 20,
        "status": "Low Stock"
      }
    ],
    "expiring": [
      {
        "medicineId": "4",
        "name": "Amoxicillin 500mg",
        "batchesExpiringIn30Days": 4,
        "expiryNote": "Expiring in 30 days",
        "status": "Expiring Soon"
      }
    ]
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

| Card | Array | Frontend uses |
|---|---|---|
| Red low-stock card | `lowStock[0]` | `name` + `"{unitsRemaining} units remaining"` |
| Expiring card | `expiring[0]` | `name` + `expiryNote` |

Empty arrays are valid (`[]`). Frontend hides a card when that array is empty.

Low stock = `currentStock < reorderPoint` (Pharmacy UI also treats `stock < 20` as red on the Rx table).  
Expiring = any batch with `expiryDate` within 30 days of today (clinic TZ).

---

## 4. List prescriptions — `GET /api/v1/pharmacy/prescriptions`

**Permission:** `pharmacy:view`

Query:

| Param | Default | Notes |
|---|---|---|
| `q` | — | Matches `patientName`, `mrn`, `prescribedBy`, item `name` |
| `status` | — | `Pending` \| `Authorized` \| `Dispensing` \| `Dispensed`. Omit = Active queue (`Authorized` + `Dispensing`, plus `Pending` if billing is off) |
| `priority` | — | `High Priority` \| `Standard` |
| `patientId` | — | string |
| `sort` | `prescribedAt:desc` | |
| `page` | `1` | |
| `pageSize` | `20` | |

Each list item is a **full `Prescription`** including `items` (the right panel uses list data, same pattern as Lab).

```json
{
  "success": true,
  "data": [],
  "total": 3,
  "page": 1,
  "pageSize": 20,
  "pageCount": 1,
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

Frontend also accepts a bare array in `data` (no pagination). Prefer the paginated envelope.

Sort Active list: `High Priority` first, then `prescribedAt` ascending (oldest waiting first).

---

## 5. Get one — `GET /api/v1/pharmacy/prescriptions/:id`

**Permission:** `pharmacy:view`

`:id` is the string public id (e.g. `"1"` or `"rx-1001"`).

**404:**

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Prescription not found",
  "errors": "Not Found",
  "timestamp": "2026-08-19T00:00:00.000Z",
  "path": "/api/v1/pharmacy/prescriptions/rx-9999"
}
```

---

## 6. Dispense one item — `POST /api/v1/pharmacy/prescriptions/:id/dispense`

**Permission:** `pharmacy:dispense`

Dispense a single row in the table. Frontend sends **0-based `itemIndex`** (same order as `items[]` in the GET response). `medicineId` is accepted as a fallback.

```json
{
  "itemIndex": 0,
  "medicineId": "1",
  "pharmacistNote": "Patient advised on potential side effects of Atorvastatin."
}
```

| Field | Type | Required |
|---|---|---|
| `itemIndex` | number (0-based) | yes unless `medicineId` is sent |
| `medicineId` | string | yes unless `itemIndex` is sent |
| `pharmacistNote` | string | no |

**Behavior:**

1. Set that item `dispensed: true`.
2. Decrement that medicine’s on-hand stock by `items[i].quantity`.
3. Write a stock `OUT` transaction (batch FEFO: earliest expiry first).
4. If **any** item is still not dispensed → `status = "Dispensing"`.
5. If **all** items are dispensed → `status = "Dispensed"`, set `dispensedAt`, `dispensedBy` (logged-in pharmacist).
6. Complete the Pharmacy queue ticket when status becomes `Dispensed`.

**Success 200** — `data` is the updated `Prescription` (full object).

| Case | HTTP | message |
|---|---|---|
| Prescription not found | 404 | `Prescription not found` |
| Item already dispensed | 409 | `Item already dispensed` |
| Insufficient stock | 409 | `Insufficient stock for {medicine name}` |
| Not authorized yet (`Pending` while billing is required) | 409 | `Prescription is not authorized` |
| Already fully dispensed | 409 | `Prescription already dispensed` |
| Not pharmacist | 403 | `Forbidden` |

---

## 7. Mark all dispensed — `POST /api/v1/pharmacy/prescriptions/:id/complete`

**Permission:** `pharmacy:dispense`

```json
{
  "pharmacistNote": "Patient advised on potential side effects of Atorvastatin."
}
```

Marks **every** remaining item `dispensed: true`, decrements stock for each, sets `status: "Dispensed"`.

**Success 200** — `data` is the updated `Prescription`.

Same 404 / 409 / 403 rules as dispense. If any item lacks stock, **do not** partial-complete: return `409 Insufficient stock for {name}` and leave status unchanged.

---

## 8. Save pharmacist note — `PATCH /api/v1/pharmacy/prescriptions/:id/note`

**Permission:** `pharmacy:dispense`  
Does **not** change `status` or `dispensed` flags.

```json
{
  "pharmacistNote": "Patient advised on potential side effects of Atorvastatin."
}
```

**Success 200** — `data` is the updated `Prescription`.

---

## 9. Medicine catalog — `GET /api/v1/pharmacy/medicines?q=`

**Permission:** `pharmacy:view` or `opd:view`

Used by OPD Prescription tab search. Pharmacy uses the same catalog so `items[].stock` stays consistent.

```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "code": "MED-001",
      "name": "Lisinopril",
      "strength": "10mg",
      "form": "Tablet",
      "stock": 142
    },
    {
      "id": "2",
      "code": "MED-002",
      "name": "Atorvastatin",
      "strength": "20mg",
      "form": "Tablet",
      "stock": 12
    },
    {
      "id": "3",
      "code": "MED-003",
      "name": "Metoprolol Succinate ER",
      "strength": "50mg",
      "form": "Tablet",
      "stock": 80
    },
    {
      "id": "4",
      "code": "MED-004",
      "name": "Amoxicillin",
      "strength": "500mg",
      "form": "Capsule",
      "stock": 40
    }
  ]
}
```

`q` matches `name`, `code`, `strength`. Omit `q` to return the active catalog (cap at 50). Inactive medicines are omitted.

Display name on a prescription line is typically `` `${name} ${strength}` `` (e.g. `"Lisinopril 10mg"`), copied onto `prescription_items.name` at create time so historical Rx labels do not change if the catalog is renamed.

---

## 10. Create from OPD — `POST /api/v1/opd/consultations/:id/prescriptions`

**Permission:** `opd:manage`

Unchanged from the OPD contract. Repeated here because the **response is the same object Pharmacy consumes**.

```json
{
  "priority": "High Priority",
  "items": [
    {
      "medicineId": "1",
      "name": "Lisinopril 10mg",
      "dosage": "1 Tab, PO, Daily",
      "duration": "30 days",
      "quantity": 30,
      "instructions": "After meal (Morning)"
    }
  ]
}
```

**Success 201** — full `Prescription` (see §11). Initial `status` is `"Pending"`. After payment / waiver → `"Authorized"`, then:

1. Prescription appears in `GET /pharmacy/prescriptions`.
2. Create a queue ticket: `department: "Pharmacy"`, `service: "Pharmacy"`, `status: "Waiting"`, token `PHR-{nnn}`.

---

## 11. Prescription shape (source of truth)

Return this object from list, get, dispense, complete, note, and OPD create.

```ts
type Gender = "Male" | "Female" | "Other";
type PrescriptionStatus = "Pending" | "Authorized" | "Dispensing" | "Dispensed";
type PrescriptionPriority = "High Priority" | "Standard";

interface PrescriptionItem {
  medicineId: string;
  name: string;            // "Lisinopril 10mg"
  form?: string;           // "Tablet"
  strength?: string;       // "10mg"
  dosage: string;          // "1 Tab, PO, Daily"
  instructions?: string;   // "After meal (Morning)"
  duration: string;        // "30 days"
  quantity: number;        // 30
  stock: number;           // live on-hand, e.g. 142
  dispensed: boolean;
}

interface Prescription {
  id: string;
  consultationId?: string;
  visitId?: string;
  patientId: string;
  patientName: string;
  mrn: string;
  age: number;
  gender: Gender;
  dateOfBirth: string;     // YYYY-MM-DD  — required, not hardcoded
  allergies: string[];     // [] if none
  prescribedBy: string;    // doctor display name
  prescribedByUserId?: string;
  department: string;      // e.g. "Cardiology"
  prescribedAt: string;    // ISO 8601
  status: PrescriptionStatus;
  priority: PrescriptionPriority;
  items: PrescriptionItem[];
  pharmacistNote?: string | null;
  dispensedAt?: string | null;
  dispensedBy?: string | null;
}
```

### Full example (Active queue card + right panel)

```json
{
  "success": true,
  "data": {
    "id": "1",
    "consultationId": "1",
    "visitId": "1",
    "patientId": "2",
    "patientName": "Marcus Johnson",
    "mrn": "MRN-2026-0002",
    "age": 45,
    "gender": "Male",
    "dateOfBirth": "1978-12-05",
    "allergies": ["Penicillin"],
    "prescribedBy": "Dr. Emily Aris",
    "prescribedByUserId": "4",
    "department": "Cardiology",
    "prescribedAt": "2026-08-19T06:30:00.000Z",
    "status": "Dispensing",
    "priority": "High Priority",
    "items": [
      {
        "medicineId": "1",
        "name": "Lisinopril 10mg",
        "form": "Tablet",
        "strength": "10mg",
        "dosage": "1 Tab, PO, Daily",
        "instructions": "After meal (Morning)",
        "duration": "30 days",
        "quantity": 30,
        "stock": 142,
        "dispensed": false
      },
      {
        "medicineId": "2",
        "name": "Atorvastatin 20mg",
        "form": "Tablet",
        "strength": "20mg",
        "dosage": "1 Tab, PO, Daily",
        "instructions": "At bedtime",
        "duration": "30 days",
        "quantity": 30,
        "stock": 12,
        "dispensed": false
      },
      {
        "medicineId": "3",
        "name": "Metoprolol Succinate ER 50mg",
        "form": "Tablet",
        "strength": "50mg",
        "dosage": "1 Tab, PO, Daily",
        "instructions": "With meal",
        "duration": "30 days",
        "quantity": 30,
        "stock": 80,
        "dispensed": true
      }
    ],
    "pharmacistNote": "Patient advised on potential side effects of Atorvastatin.",
    "dispensedAt": null,
    "dispensedBy": null
  },
  "timestamp": "2026-08-19T07:00:00.000Z"
}
```

`patientId` is a string. No nested patient object required on the Pharmacy list (denormalize `patientName`, `mrn`, `age`, `gender`, `dateOfBirth`, `allergies` onto the prescription at create time, or join on read).

JSON keys are camelCase. Do **not** send `patient_name`, `date_of_birth`, `pharmacist_note` as the primary JSON.

### Status workflow

```
Pending → Authorized → Dispensing → Dispensed
```

| Status | When | Pharmacy tab |
|---|---|---|
| `Pending` | Created from OPD; awaiting payment / authorization | hide if billing is required |
| `Authorized` | Paid or waived; ready to dispense | **Active** |
| `Dispensing` | At least one item dispensed, not all | **Active** |
| `Dispensed` | All items dispensed (or Complete clicked) | **Dispensed** |

---

## 12. Tables the backend must have (update schema if missing)

```
medicines
  id, public_id, code, name, strength, form,
  reorder_point, is_active, created_at, updated_at

medicine_batches
  id, medicine_id, batch_number, expiry_date, quantity

prescriptions
  id, consultation_id, visit_id, patient_id,
  prescribed_by_user_id, department, prescribed_at,
  status, priority, pharmacist_note,
  dispensed_at, dispensed_by_user_id,
  created_at, updated_at

prescription_items
  id, prescription_id, medicine_id,
  name, form, strength,
  dosage, instructions, duration, quantity,
  dispensed, dispensed_at

stock_transactions
  id, medicine_id / item_id, type,   -- type: IN | OUT | TRANSFER | ADJUSTMENT
  quantity, batch_number, performed_by, at, notes
```

**Columns Pharmacy needs that are easy to miss — add them if absent:**

| Table | Column | Why |
|---|---|---|
| `prescriptions` | `priority` | `"High Priority"` \| `"Standard"` badge |
| `prescriptions` | `pharmacist_note` | textarea |
| `prescriptions` | `department` | header / audit |
| `prescriptions` | `dispensed_at`, `dispensed_by_user_id` | complete audit |
| `prescription_items` | `name` | snapshot label on the table |
| `prescription_items` | `dosage` | `1 Tab, PO, Daily` |
| `prescription_items` | `instructions` | subtitle under dosage |
| `prescription_items` | `duration` | `30 days` |
| `prescription_items` | `quantity` | stock decrement + “(30 Tabs)” |
| `prescription_items` | `dispensed` | boolean per row |
| `prescription_items` | `form`, `strength` | optional subtitle under medication name |
| `medicines` | `strength`, `form`, `code` | catalog search |
| `medicines` | `reorder_point` | low-stock alert |
| `medicine_batches` | `expiry_date`, `quantity` | expiring alert + FEFO |

Patient fields (`patientName`, `mrn`, `age`, `gender`, `dateOfBirth`, `allergies`) come from `patients` (join). Do not omit `dateOfBirth` or `allergies` from the JSON.

On-hand `stock` on each item = `SUM(medicine_batches.quantity)` for that `medicine_id` (or derived from transactions). Recompute on every GET / after dispense.

---

## 13. Permissions

| Action | Permission |
|---|---|
| See Pharmacy menu, queue, detail, stats, alerts, catalog | `pharmacy:view` |
| Dispense item, complete Rx, save note | `pharmacy:dispense` |

Use colon form in JWT: `pharmacy:view`, `pharmacy:dispense`. Frontend also accepts `pharmacy.view`.

Pharmacist role seed:

| Field | Value |
|---|---|
| Username | `pharmacist` |
| Password | `Admin@123` |
| roleName | `pharmacist` |
| Title | `Lead Pharmacist` |
| Department | `Pharmacy` |
| Status | `Active` |
| Permissions | `dashboard:view`, `patients:view`, `pharmacy:view`, `pharmacy:dispense`, `inventory:view`, `notifications:view` |

Doctor may have `pharmacy:view` only. Inventory Officer does **not** need `pharmacy:dispense`.

---

## 14. Error envelope (same as login)

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Prescription not found",
  "errors": "Not Found",
  "timestamp": "2026-08-19T07:20:00.000Z",
  "path": "/api/v1/pharmacy/prescriptions/9999"
}
```

Frontend shows `message` in a toast.

`401` on any Pharmacy call clears the session and returns the user to `/login`.

---

## 15. Frontend mapping (do not rename these keys)

| UI | Frontend reads |
|---|---|
| Queue name | `patientName` |
| Queue second line | `` `${mrn} • ${prescribedBy}` `` |
| Queue priority badge | `priority` |
| Queue med count | `items.length` |
| Active vs Dispensed tabs | `status !== "Dispensed"` vs `=== "Dispensed"` |
| Header name | `patientName` |
| Header meta | `` `Age: ${age} • ${gender} • DOB: ${dateOfBirth}` `` |
| Allergy line | `allergies.join(", ")` |
| Prescribed By | `prescribedBy` |
| Table medication | `items[].name` |
| Table dosage | `items[].dosage` |
| Table duration | `items[].duration` |
| Table stock | `items[].dispensed` ? `"Dispensed"` : `` `${items[].stock} in stock` `` |
| Pharmacist note | `pharmacistNote` |
| Low-stock card | `alerts.lowStock[0].name` / `unitsRemaining` |
| Expiring card | `alerts.expiring[0].name` / `expiryNote` |
| Dispense rate | `stats.todayDispenseCount` / `todayDispenseTrendPercent` |

Do **not** send snake_case as the primary JSON.

---

## 16. Seed for local integration

After `npx prisma migrate deploy`, `npx prisma generate`, and `npx prisma db seed`, login as `pharmacist` / `Admin@123` must **not** show an empty Pharmacy page.

### Seed medicines

| public id | code | name | strength | form | on-hand | reorderPoint |
|---|---|---|---|---|---|---|
| `1` | `MED-001` | Lisinopril | 10mg | Tablet | 142 | 20 |
| `2` | `MED-002` | Atorvastatin | 20mg | Tablet | 12 | 20 |
| `3` | `MED-003` | Metoprolol Succinate ER | 50mg | Tablet | 80 | 20 |
| `4` | `MED-004` | Amoxicillin | 500mg | Capsule | 40 | 20 |
| `5` | `MED-005` | Amlodipine | 5mg | Tablet | 120 | 20 |

Give Amoxicillin at least one batch expiring within 30 days (so the expiring alert card is not empty).

### Seed prescriptions (match the Pharmacy UI)

| id | Patient | MRN | Status | Priority | Items | Prescriber |
|---|---|---|---|---|---|---|
| `1` | Marcus Johnson | `MRN-2026-0002` | `Dispensing` | `High Priority` | Lisinopril (not dispensed), Atorvastatin (not dispensed, stock 12), Metoprolol (already dispensed) | Dr. Emily Aris |
| `2` | Elena Rodriguez | `MRN-2026-0003` | `Authorized` | `Standard` | Amoxicillin 500mg × 1 | Dr. Chen |
| `3` | William Smith | `MRN-2026-0004` | `Authorized` | `Standard` | 4 medicines (any catalog rows) | Dr. Emily Aris |
| `4` | Robert Chen | `MRN-2026-0001` | `Dispensed` | `Standard` | Amlodipine 5mg | Doctor |

Marcus Johnson header seed:

- `age`: 45, `gender`: `Male`, `dateOfBirth`: `1978-12-05`
- `allergies`: `["Penicillin"]`
- `department`: `Cardiology`
- `pharmacistNote`: `"Patient advised on potential side effects of Atorvastatin."`

That single record fills: High Priority card, allergy warning, mixed Dispense / Dispensed rows, and low-stock red badge on Atorvastatin.

Also seed queue ticket `PHR-88` for Marcus (Waiting, Pharmacy) as in the Queue contract.

---

## 17. Side effects (other modules)

When a prescription becomes `Authorized`:

1. Visible on Pharmacy Active tab.
2. `POST` equivalent of a queue ticket: department `Pharmacy`, service `Pharmacy`, status `Waiting`.

When it becomes `Dispensed`:

1. Complete the Pharmacy queue ticket.
2. Increment dashboard `pharmacyDispensed` / `pharmacyLoad.dispensed`.
3. Patient chart Prescriptions tab can list the same rows.

Dispense **must** reduce inventory (`stock_transactions` type `OUT`). Otherwise the Stock column and alerts lie.

---

## 18. What is out of scope for first Pharmacy integration

- Print Label PDF endpoint (browser print is enough)
- “Check Stock” / “Request Restock” buttons (design mock; Inventory page owns restock)
- Editing prescribed dosage (pharmacist dispenses what the doctor sent)
- Partial quantity dispense (dispense the full `items[].quantity` or nothing)
- Substituting a different medicine
- Insurance / copay at the counter (Billing module)
