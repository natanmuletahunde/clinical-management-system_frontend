# Lab Module — Frontend Integration Contract

This is the confirmed backend contract for the Laboratory page (`/laboratory`). Frontend can keep its current field names, statuses, and payloads.

**Base URL:** `/api/v1`  
**Auth:** `Authorization: Bearer <accessToken>` on every call  
**Envelope:** `{ success, data, timestamp }` — frontend reads `response.data`  
**IDs:** strings (same as login user `id`)  
**Frontend env:** `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`  
**Permissions:** `lab:view` (list / detail / stats / catalog) · `lab:manage` (draft, verify & release, collect sample)

Role that uses this page: `laboratory_staff` (frontend `LAB_STAFF`). Doctors have `lab:view` only.

---

## Section checklist (confirmed)

| Item | Backend |
|---|---|
| List URL | `GET /api/v1/lab/orders` |
| Detail URL | `GET /api/v1/lab/orders/:id` |
| Stats URL | `GET /api/v1/lab/stats` |
| Test catalog URL | `GET /api/v1/lab/tests` |
| Save draft | `PATCH /api/v1/lab/orders/:id/draft` |
| Verify & Release | `POST /api/v1/lab/orders/:id/verify` |
| Collect sample (optional) | `POST /api/v1/lab/orders/:id/collect` |
| Create from OPD (optional) | `POST /api/v1/lab/orders` |
| Envelope | `{ success, data, timestamp }` |
| Date/time | ISO 8601 in storage (`orderedAt`, `collectedAtDate`). Display string `collectedAt` is also returned (`09:42 AM` in `Africa/Addis_Ababa`) |
| Status strings | exact Title Case: `Pending` \| `Authorized` \| `Collected` \| `Processing` \| `Verified` \| `Released` |
| Priority strings | `STAT` \| `Urgent` \| `Routine` |
| Result flag strings | `Normal` \| `Low` \| `High` \| `Critical` |
| Seed lab staff | `lab` / `Admin@123` |

---

## 1. Stats — `GET /api/v1/lab/stats`

**Permission:** `lab:view`

```json
{
  "success": true,
  "data": {
    "pendingOrders": 2,
    "pendingTrendPercent": 100,
    "pendingTrendUp": true,
    "samplesCollected": 1,
    "processing": 2,
    "resultsReady": 0
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

| Card | Field | Meaning |
|---|---|---|
| Pending Orders | `pendingOrders` | `Pending` or `Authorized` |
| Samples Collected | `samplesCollected` | `Collected` |
| Processing | `processing` | `Processing` |
| Results Ready | `resultsReady` | `Verified` or `Released` |

`pendingTrendPercent` / `pendingTrendUp` compare this week vs the previous week.

Dashboard can reuse the same counts from this endpoint or from `GET /api/v1/dashboard/summary`:

- `labPending` = `pendingOrders`
- `labTotal` = pending + collected + processing + results ready
- `labLoad.pending` / `labLoad.processing` / `labLoad.total`

---

## 2. List orders — `GET /api/v1/lab/orders`

**Permission:** `lab:view`

Query: `q`, `status`, `priority`, `testCode`, `patientId`, `sort` (default `orderedAt:desc`), `page` (1), `pageSize` (20).

`q` matches `orderNo`, `patientName`, `patientMeta`, and test names.

Each list item is a full `LabOrder` including `results` and `technicianNotes` (the Result Entry panel uses list data).

```json
{
  "success": true,
  "data": [],
  "total": 5,
  "page": 1,
  "pageSize": 20,
  "pageCount": 1,
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

---

## 3. Get one — `GET /api/v1/lab/orders/:id`

**Permission:** `lab:view`

`:id` may be `lab-8921`, `ORD-8921`, or the numeric primary key.

**404:**

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Lab order not found",
  "errors": "Not Found",
  "timestamp": "2026-08-19T00:00:00.000Z",
  "path": "/api/v1/lab/orders/lab-8921"
}
```

---

## 4. Test catalog — `GET /api/v1/lab/tests`

**Permission:** `lab:view` or `opd:manage`

`data` is `LaboratoryTest[]` plus `shortLabel`, `isActive`, and `analytes`.

---

## 5. Save Draft — `PATCH /api/v1/lab/orders/:id/draft`

**Permission:** `lab:manage`  
Does not change `status`.

```json
{
  "results": [
    {
      "analyte": "WBC Count",
      "value": "8.4",
      "unit": "x10³/µL",
      "reference": "4.5-11.0",
      "flag": "Normal"
    }
  ],
  "technicianNotes": "Mild anemia. Repeat if clinically indicated."
}
```

**Success 200** — `data` is the updated `LabOrder`.

---

## 6. Verify & Release — `POST /api/v1/lab/orders/:id/verify`

**Permission:** `lab:manage`

Same body as draft. Sets `status` to `Verified` and fills `verifiedBy` / `verifiedAt`.

| Case | HTTP | message |
|---|---|---|
| Order not found | 404 | `Lab order not found` |
| Sample not collected (`Pending` / `Authorized`) | 409 | `Sample has not been collected` |
| Already released | 409 | `Results already released` |
| Missing results | 400 | `Results are required` |
| Not lab staff | 403 | `Forbidden` |

---

## 7. Collect sample — `POST /api/v1/lab/orders/:id/collect`

**Permission:** `lab:manage`

```json
{ "collectedAt": "2026-08-19T09:42:00.000Z" }
```

Sets `status` to `Collected` and fills `collectedAt` display (`09:42 AM` in clinic TZ).

---

## 8. Create from OPD — `POST /api/v1/lab/orders`

**Permission:** `lab:manage` or `opd:manage`

```json
{
  "patientId": "2",
  "consultationId": "c-1001",
  "priority": "STAT",
  "testIds": ["lt-cbc"],
  "orderedByUserId": "4"
}
```

Generates `orderNo` (`ORD-####`), copies `patientName` / `patientMeta`, sets `status: Pending`, and pre-creates empty result rows from the analyte catalog.

---

## 9. LabOrder shape (source of truth)

```ts
type LabOrderStatus = "Pending" | "Authorized" | "Collected" | "Processing" | "Verified" | "Released";
type LabPriority = "STAT" | "Urgent" | "Routine";

interface LabResult {
  analyte: string;
  value: string;
  unit: string;
  reference: string;
  flag?: "Normal" | "Low" | "High" | "Critical";
}

interface LabOrder {
  id: string;
  orderNo: string;
  patientId: string;
  patientName: string;
  patientMeta: string;
  tests: string[];
  status: LabOrderStatus;
  priority: LabPriority;
  orderedBy: string;
  orderedAt?: string;
  collectedAtDate?: string | null;
  collectedAt?: string | null;
  results?: LabResult[];
  technicianNotes?: string;
}
```

`patientId` is a string. No nested patient object on the Lab list.  
`patientMeta` format: `DOB: MM/DD/YY • F` or `DOB: MM/DD/YY • M`.  
JSON keys are camelCase (`orderNo`, not `order_no`).

Workflow: `Pending` → `Authorized` → `Collected` → `Processing` → `Verified` → `Released`.

---

## 10. Seed

| Field | Value |
|---|---|
| Username | `lab` |
| Password | `Admin@123` |
| roleName | `laboratory_staff` |
| Title | `Laboratory Staff` |
| Department | `Laboratory` |
| Status | `Active` |
| Permissions | `dashboard:view`, `patients:view`, `lab:view`, `lab:manage`, `notifications:view` |

Catalog: CBC, Lipid Panel, CMP, HbA1c, Thyroid (public ids `lt-cbc`, `lt-lipid`, `lt-cmp`, `lt-hba1c`, `lt-thyroid`).

Demo orders: `ORD-8921` … `ORD-8925` (`lab-8921` … `lab-8925`) matching the Lab page table + Result Entry panel:

| Order | Patient | Test | Status | Priority |
|---|---|---|---|---|
| `ORD-8921` | Sarah Jenkins | CBC | Processing | STAT |
| `ORD-8922` | Marcus Thorne | Lipid Panel | Pending | Routine |
| `ORD-8923` | Elena Rodriguez | CMP | Collected | Routine |
| `ORD-8924` | James Wilson | HbA1c | Processing | Urgent |
| `ORD-8925` | Amanda Lee | Thyroid | Pending | Routine |
