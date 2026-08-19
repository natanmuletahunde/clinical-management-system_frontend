# Inventory Module — Frontend Integration Contract

This is the **frontend source of truth** for the Inventory page (`/inventory`). Backend matches these request/response shapes. Field names are not renamed for the frontend.

If the current inventory tables are missing columns, **update the tables and the API** so the payload below can be returned without frontend mapping.

Same conventions as [LOGIN_BACKEND_INTEGRATION.md](./LOGIN_BACKEND_INTEGRATION.md).

**Frontend route:** `/inventory` (sidebar label: **Inventory**)  
**Base URL:** `/api/v1`  
**Auth:** `Authorization: Bearer <accessToken>` on every call  
**Envelope:** `{ success, data, timestamp }` — frontend reads `response.data`  
**IDs:** strings (same as login user `id`, e.g. `"1"`)  
**JSON:** camelCase (`itemCode` is not used — the field is `code`)  
**Permissions:** `inventory:view` (open the page, list, stats, transactions) · `inventory:manage` (create/edit item, Stock In, Stock Out, Adjustment)

Frontend env: `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`

Role that uses this page: `inventory_officer` (frontend `INVENTORY_OFFICER`). Pharmacist has `inventory:view` only. System Admin bypasses checks.

---

## Section checklist

| Item | Backend |
|---|---|
| Stats URL | `GET /api/v1/inventory/stats` |
| List items URL | `GET /api/v1/inventory/items` |
| Get one item URL | `GET /api/v1/inventory/items/:id` |
| Create item | `POST /api/v1/inventory/items` |
| Update item | `PATCH /api/v1/inventory/items/:id` |
| List transactions | `GET /api/v1/inventory/transactions` |
| Stock In | `POST /api/v1/inventory/transactions` with `type: "IN"` |
| Stock Out | `POST /api/v1/inventory/transactions` with `type: "OUT"` |
| Adjustment | `POST /api/v1/inventory/transactions` with `type: "ADJUSTMENT"` |
| Alerts (Pharmacy widget) | `GET /api/v1/inventory/alerts` |
| Envelope | `{ success, data, timestamp }` |
| IDs | strings (`"1"`) |
| Date/time | ISO 8601 (`at`, `expiryDate` as `YYYY-MM-DD`) |
| Category strings | exact: `Medicine` \| `Consumables` \| `Equipment` |
| Status strings | exact Title Case: `In Stock` \| `Low Stock` \| `Expiring Soon` \| `Out of Stock` |
| Transaction type strings | exact uppercase: `IN` \| `OUT` \| `TRANSFER` \| `ADJUSTMENT` |
| Permissions | `inventory:view`, `inventory:manage` (colon form in JWT) |
| Seed officer | `inventory` / `Admin@123` |

Frontend currently still mocks `inventoryService.list()`. Wire to these endpoints after backend matches this contract.

---

## 0. What the Inventory page shows (full UI)

**Title:** Inventory Management  
**Description:** Manage clinic supplies, track medications, and monitor stock levels.

### 0.1 Header actions

| Button | Permission | API |
|---|---|---|
| **Stock Out** | `inventory:manage` | `POST /inventory/transactions` `{ type: "OUT", ... }` |
| **Adjustment** | `inventory:manage` | `POST /inventory/transactions` `{ type: "ADJUSTMENT", ... }` |
| **Stock In** | `inventory:manage` | `POST /inventory/transactions` `{ type: "IN", ... }` |

`TRANSFER` exists on the transaction type enum. There is **no Transfer button** on this page. Support the type in the table for future use / pharmacy dispense (dispense writes `OUT`).

### 0.2 KPI cards (3) — these must come from the API

Do **not** leave these as frontend constants.

| Card label | Field in `stats` | How to compute | Design sample |
|---|---|---|---|
| Total Unique Items | `totalUniqueItems` | count of inventory items | `1248` (shown as `1,248`) |
| Total Unique Items hint | `itemsAddedThisMonth` | items created this calendar month | `12` → `+12 this month` |
| Low Stock Alerts | `lowStockAlerts` | count where `status === "Low Stock"` **or** `currentStock > 0 AND currentStock <= reorderPoint` | `24` (shown in error red) |
| Low Stock hint | static copy | — | `Requires immediate reorder` |
| Expiring &lt; 30 Days | `expiringWithin30Days` | count of **items** that have at least one batch with `expiryDate` within 30 days and `quantity > 0` | `8` |
| Expiring hint | `expiringBatchCount` | count of those **batches** | `3` → `Across 3 batches` |

### 0.3 Table toolbar (filters)

| Control | Query param | Values |
|---|---|---|
| Category select | `category` | omit / empty = All. Exact: `Medicine`, `Consumables`, `Equipment` |
| Status select | `status` | omit / empty = All. Exact: `In Stock`, `Low Stock`, `Out of Stock`, `Expiring Soon` |
| Filter table… | `q` | matches `code` and `name` (case-insensitive) |
| Pagination | `page`, `pageSize` | default `page=1`, `pageSize=20` |

Footer text: `Showing {from} to {to} of {total} entries`.

### 0.4 Table columns (exactly these)

| Column | Frontend field | Notes |
|---|---|---|
| Item Code | `code` | tabular, e.g. `MED-001` |
| Item Name | `name` | primary line |
| Item Name subtitle (optional, red) | `expiryNote` | e.g. `Batch B-778 expires in 12 days`. Omit / null when not expiring |
| Category | `category` | exact enum |
| Stock Level | `currentStock` + `unit` | shown as `{currentStock} {unit}`. **Red** when `status === "Low Stock"` |
| Reorder Pt. | `reorderPoint` | integer |
| Status | `status` | exact enum; badge colors below |
| Actions | `id` | Edit icon → `PATCH /inventory/items/:id` |

Status badge mapping (frontend `appointmentTone`):

| Backend `status` | Badge |
|---|---|
| `In Stock` | success (green) |
| `Low Stock` | danger (red) |
| `Expiring Soon` | urgent (orange) |
| `Out of Stock` | default/neutral |

Low-stock rows also use error color on the **Stock Level** cell. Backend does not need a flag; frontend uses `status === "Low Stock"`.

### 0.5 Stock transactions panel (below the table)

Heading: **Stock transactions**

Each row is displayed as:

```
{at date YYYY-MM-DD} • {type} • {itemName} • {quantity} • {batchNumber} • {performedBy}
```

Example: `2026-08-19 • IN • Amoxicillin 500mg • 500 • B-441 • Inventory Officer`

### 0.6 Stock In / Out / Adjustment modal (payload the form will send)

The current UI is a stub. Backend must accept this body so frontend can wire the form without another table change.

| Form field | Body key | IN | OUT | ADJUSTMENT |
|---|---|---|---|---|
| Item | `itemId` | required | required | required |
| Quantity | `quantity` | required, &gt; 0 | required, &gt; 0 | required, ≠ 0 (signed: + increase, − decrease) |
| Batch number | `batchNumber` | required for `Medicine`; optional otherwise | optional (FEFO if omitted) | optional |
| Expiry date | `expiryDate` | required for `Medicine` (`YYYY-MM-DD`) | not sent | not sent |
| Notes / reason | `notes` | optional | optional | required for ADJUSTMENT |

`performedBy` is taken from the JWT user (`firstName + lastName` or `title`). Do not require it in the body.

---

## 1. Stats — `GET /api/v1/inventory/stats`

**Permission:** `inventory:view`

```json
{
  "success": true,
  "data": {
    "totalUniqueItems": 1248,
    "itemsAddedThisMonth": 12,
    "lowStockAlerts": 24,
    "expiringWithin30Days": 8,
    "expiringBatchCount": 3
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

| Field | Type | Meaning |
|---|---|---|
| `totalUniqueItems` | number | Distinct inventory items (not batches) |
| `itemsAddedThisMonth` | number | Items whose `createdAt` is in the current calendar month (clinic TZ `Africa/Addis_Ababa`) |
| `lowStockAlerts` | number | Items at or below reorder point, still with stock &gt; 0 |
| `expiringWithin30Days` | number | Distinct items with a positive batch expiring within 30 days |
| `expiringBatchCount` | number | Those batches (hint: `Across {n} batches`) |

---

## 2. List items — `GET /api/v1/inventory/items`

**Permission:** `inventory:view`

Query: `q`, `category`, `status`, `sort` (default `code:asc`), `page` (1), `pageSize` (20).

`q` matches `code` and `name`.

```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "code": "MED-001",
      "name": "Amoxicillin 500mg",
      "category": "Medicine",
      "currentStock": 450,
      "unit": "Caps",
      "reorderPoint": 100,
      "status": "In Stock",
      "expiryNote": null
    }
  ],
  "total": 1248,
  "page": 1,
  "pageSize": 20,
  "pageCount": 63,
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

Each list item is a flat `InventoryItem`. Do **not** nest batches on the list (keep the table payload small). `currentStock`, `status`, and `expiryNote` are **computed on every GET** (section 7).

---

## 3. Get one — `GET /api/v1/inventory/items/:id`

**Permission:** `inventory:view`

Returns the item **plus** its batches (Edit / Stock In uses this).

`:id` may be the numeric PK (`"1"`) or the public `code` (`MED-001`).

```json
{
  "success": true,
  "data": {
    "id": "3",
    "code": "MED-112",
    "name": "Ibuprofen 400mg",
    "category": "Medicine",
    "currentStock": 820,
    "unit": "Tabs",
    "reorderPoint": 200,
    "status": "Expiring Soon",
    "expiryNote": "Batch B-778 expires in 12 days",
    "batches": [
      {
        "id": "b-1",
        "itemId": "3",
        "batchNumber": "B-778",
        "expiryDate": "2026-08-31",
        "quantity": 200
      },
      {
        "id": "b-2",
        "itemId": "3",
        "batchNumber": "B-901",
        "expiryDate": "2027-04-15",
        "quantity": 620
      }
    ]
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

**404:**

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Inventory item not found",
  "errors": "Not Found",
  "timestamp": "2026-08-19T00:00:00.000Z",
  "path": "/api/v1/inventory/items/99"
}
```

---

## 4. Create item — `POST /api/v1/inventory/items`

**Permission:** `inventory:manage`

Used by the future “Add item” / first-time catalog. Opening stock is **not** set here — use Stock In so every quantity change is a transaction.

```json
{
  "code": "MED-330",
  "name": "Metformin 500mg",
  "category": "Medicine",
  "unit": "Tabs",
  "reorderPoint": 150
}
```

| Field | Type | Required | Rules |
|---|---|---|---|
| `code` | string | yes | Unique. Pattern: `{CAT}-{nnn}` e.g. `MED-001`, `CON-042`, `EQ-010` |
| `name` | string | yes | Display name, include strength for medicines (`Amoxicillin 500mg`) |
| `category` | enum | yes | `Medicine` \| `Consumables` \| `Equipment` |
| `unit` | string | yes | Short unit label shown next to stock: `Caps`, `Tabs`, `Box`, `pcs`, `Vials` |
| `reorderPoint` | number | yes | Integer ≥ 0 |

**Success 201** — `data` is the new `InventoryItem` (`currentStock: 0`, `status: "Out of Stock"`, `expiryNote: null`).

| Case | HTTP | message |
|---|---|---|
| Duplicate `code` | 409 | `Item code already exists` |
| Invalid category | 400 | `Invalid category` |

---

## 5. Update item — `PATCH /api/v1/inventory/items/:id`

**Permission:** `inventory:manage`

Used by the **Edit** icon. Does **not** change stock (stock only moves through transactions).

```json
{
  "name": "Amoxicillin 500mg",
  "category": "Medicine",
  "unit": "Caps",
  "reorderPoint": 120
}
```

`code` may be sent; reject change if another item already uses it.

**Success 200** — `data` is the updated `InventoryItem` (recompute `status` because `reorderPoint` may have changed).

---

## 6. Record stock movement — `POST /api/v1/inventory/transactions`

**Permission:** `inventory:manage`

One endpoint for Stock In, Stock Out, and Adjustment. `type` selects the behaviour.

### 6.1 Stock In (`type: "IN"`)

Increases stock. Creates or adds to a batch.

```json
{
  "itemId": "1",
  "type": "IN",
  "quantity": 500,
  "batchNumber": "B-441",
  "expiryDate": "2027-03-01",
  "notes": "Supplier delivery — PO-8841"
}
```

- If `batchNumber` already exists for this item, add `quantity` to that batch (keep existing `expiryDate` unless a new one is sent).
- If new batch, insert `inventory_batches` row.
- `expiryDate` is required when the item `category` is `Medicine`.

### 6.2 Stock Out (`type: "OUT"`)

Decreases stock. Pharmacy dispense should also write this type (or call the same service).

```json
{
  "itemId": "2",
  "type": "OUT",
  "quantity": 10,
  "batchNumber": "B-12",
  "notes": "Issued to OPD"
}
```

- If `batchNumber` is sent, deduct from that batch only. **409** if that batch does not have enough quantity.
- If `batchNumber` is omitted, deduct **FEFO** (earliest `expiryDate` first, then remaining batches).
- Never allow `currentStock` to go below 0. **409** `Insufficient stock`.

### 6.3 Adjustment (`type: "ADJUSTMENT"`)

Signed quantity. Positive = increase, negative = decrease. Used for count corrections / damage / expiry write-off.

```json
{
  "itemId": "3",
  "type": "ADJUSTMENT",
  "quantity": -15,
  "batchNumber": "B-778",
  "notes": "Damaged blister packs — write off"
}
```

`notes` is required. If decreasing, same FEFO / batch rules as OUT.

### 6.4 Success 201

`data` is the created `StockTransaction`. Frontend reloads items + transactions after save.

```json
{
  "success": true,
  "data": {
    "id": "t-1",
    "itemId": "1",
    "itemName": "Amoxicillin 500mg",
    "type": "IN",
    "quantity": 500,
    "batchNumber": "B-441",
    "performedBy": "Inventory Officer",
    "at": "2026-08-19T10:15:00.000Z",
    "notes": "Supplier delivery — PO-8841"
  },
  "timestamp": "2026-08-19T10:15:00.000Z"
}
```

### 6.5 Failures

| Case | HTTP | message |
|---|---|---|
| Item not found | 404 | `Inventory item not found` |
| Insufficient stock | 409 | `Insufficient stock` |
| Batch not found / not enough on that batch | 409 | `Insufficient batch quantity` |
| Missing results / invalid type | 400 | `Invalid stock transaction` |
| Adjustment without notes | 400 | `Adjustment reason is required` |
| Medicine IN without expiry | 400 | `Expiry date is required` |
| Not inventory staff | 403 | `Forbidden` |

---

## 7. List transactions — `GET /api/v1/inventory/transactions`

**Permission:** `inventory:view`

Query: `itemId`, `type`, `from`, `to` (ISO date), `page` (1), `pageSize` (20), `sort` (default `at:desc`).

The Inventory page loads the **latest page** (no filters) for the panel under the table.

```json
{
  "success": true,
  "data": [
    {
      "id": "t-1",
      "itemId": "1",
      "itemName": "Amoxicillin 500mg",
      "type": "IN",
      "quantity": 500,
      "batchNumber": "B-441",
      "performedBy": "Inventory Officer",
      "at": "2026-08-19T10:15:00.000Z",
      "notes": "Supplier delivery — PO-8841"
    }
  ],
  "total": 3,
  "page": 1,
  "pageSize": 20,
  "pageCount": 1,
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

`quantity` on the transaction is the **movement amount** (always positive for IN/OUT; signed for ADJUSTMENT). Display as-is.

---

## 8. Alerts — `GET /api/v1/inventory/alerts`

**Permission:** `inventory:view` or `pharmacy:view`

Pharmacy page widget **Department Inventory Alerts** uses this. Inventory page KPIs use `/stats`; this list is the actual alert cards.

```json
{
  "success": true,
  "data": {
    "lowStock": [
      {
        "id": "4",
        "name": "Atorvastatin 20mg",
        "currentStock": 12,
        "unit": "Tabs",
        "reorderPoint": 50
      }
    ],
    "expiring": [
      {
        "id": "1",
        "name": "Amoxicillin 500mg",
        "batchNumber": "B-441",
        "expiryDate": "2026-09-18",
        "daysUntilExpiry": 30
      }
    ]
  },
  "timestamp": "2026-08-19T00:00:00.000Z"
}
```

Pharmacy cards:

- low stock → `{name}` + `{currentStock} units remaining`
- expiring → `{name}` + `Expiring in {daysUntilExpiry} days`

---

## 9. Shapes (source of truth)

```ts
type StockStatus = "In Stock" | "Low Stock" | "Expiring Soon" | "Out of Stock";
type InventoryCategory = "Medicine" | "Consumables" | "Equipment";
type StockTxnType = "IN" | "OUT" | "TRANSFER" | "ADJUSTMENT";

interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: InventoryCategory;
  currentStock: number;
  unit: string;
  reorderPoint: number;
  status: StockStatus;
  expiryNote?: string | null;
}

interface InventoryBatch {
  id: string;
  itemId: string;
  batchNumber: string;
  expiryDate: string;   // YYYY-MM-DD
  quantity: number;
}

interface StockTransaction {
  id: string;
  itemId: string;
  itemName: string;
  type: StockTxnType;
  quantity: number;
  batchNumber?: string | null;
  performedBy: string;
  at: string;           // ISO 8601
  notes?: string | null;
}
```

JSON keys are camelCase (`currentStock`, not `current_stock`; `reorderPoint`, not `reorder_pt`).

`id` is a string. No nested supplier / department objects on the list.

---

## 10. How to compute `currentStock`, `status`, `expiryNote`

Do **not** store `currentStock` / `status` / `expiryNote` as the only source of truth. Derive them on read from batches (batches are the quantity ledger). Transactions are the audit log that created those batch changes.

```
currentStock = SUM(inventory_batches.quantity) WHERE item_id = item AND quantity > 0
```

Status **priority** (one badge per row — first match wins):

1. `Out of Stock` if `currentStock === 0`
2. `Low Stock` if `currentStock > 0` AND `currentStock <= reorderPoint`
3. `Expiring Soon` if any batch with `quantity > 0` has `expiryDate` in the next **30 days** (clinic TZ `Africa/Addis_Ababa`)
4. `In Stock` otherwise

This matches the design: Ibuprofen has 820 Tabs (above reorder 200) but badge is **Expiring Soon**. Surgical Masks has 45 (below reorder 50) so badge is **Low Stock** even if a batch were also near expiry.

`expiryNote` (optional string on the item):

- If at least one positive batch expires within 30 days, set:
  `Batch {batchNumber} expires in {n} days`
- Use the **soonest** expiring batch.
- `n = 1` → `expires in 1 day` (optional singular). Design sample uses `expires in 12 days`.
- If none, return `null` (do not send empty string).

Frontend already renders `expiryNote` in error red under the item name. Backend does not send HTML.

---

## 11. Suggested backend tables

Update existing tables if names differ so the GET payload can be built without frontend mapping.

```
inventory_items
  id              PK (stringify in JSON)
  code            varchar unique          → code          (MED-001)
  name            varchar                 → name
  category        enum                    → category      (Medicine | Consumables | Equipment)
  unit            varchar                 → unit          (Caps, Tabs, Box, pcs)
  reorder_point   int                     → reorderPoint
  created_at      timestamptz             → used for itemsAddedThisMonth
  updated_at      timestamptz
  clinic_id       FK (if multi-clinic)

inventory_batches
  id              PK
  item_id         FK inventory_items      → itemId
  batch_number    varchar                 → batchNumber
  expiry_date     date                    → expiryDate    (YYYY-MM-DD)
  quantity        int                     → quantity      (>= 0)
  unique (item_id, batch_number)

stock_transactions
  id              PK
  item_id         FK inventory_items      → itemId
  item_name       varchar                 → itemName      (denormalized snapshot)
  type            enum                    → type          (IN | OUT | TRANSFER | ADJUSTMENT)
  quantity        int                     → quantity      (signed for ADJUSTMENT)
  batch_number    varchar null            → batchNumber
  performed_by    varchar                 → performedBy   (staff display name)
  performed_by_user_id  FK users null
  notes           text null               → notes
  at              timestamptz             → at
```

`currentStock`, `status`, and `expiryNote` are **not** stored columns (or are cached columns refreshed after every transaction). Compute on read.

Medicine catalog used by OPD (`GET /api/v1/pharmacy/medicines`) should read **Medicine** rows from `inventory_items`:

| Pharmacy `Medicine` field | Inventory source |
|---|---|
| `id` | `inventory_items.id` (string) |
| `code` | `code` |
| `name` | item name without duplicating strength if you split it; OPD sample is `{name}` + `{strength}` |
| `stock` | `currentStock` |

Keep one stock number. Do not maintain a separate pharmacy stock table that can drift.

When pharmacy **dispenses**, insert `stock_transactions` with `type: "OUT"` and deduct batches FEFO so Inventory and Pharmacy stay in sync.

---

## 12. Seed user

| Field | Value |
|---|---|
| Username | `inventory` |
| Password | `Admin@123` |
| roleName | `inventory_officer` |
| Title | `Inventory Officer` |
| Department | `Inventory` |
| Status | `Active` |
| Permissions | `dashboard:view`, `inventory:view`, `inventory:manage`, `notifications:view` |

Pharmacist (`pharmacist`) already has `inventory:view` (read-only). System Admin has all.

---

## 13. Seed items (match the Inventory page + Pharmacy alerts)

Insert these so `/inventory` and Pharmacy alerts are not empty after seed. IDs are strings.

### Items

| id | code | name | category | currentStock | unit | reorderPoint | status | expiryNote |
|---|---|---|---|---|---|---|---|---|
| `"1"` | `MED-001` | Amoxicillin 500mg | Medicine | 450 | Caps | 100 | In Stock | `null` (or expiring card if a batch is within 30 days) |
| `"2"` | `CON-042` | Surgical Masks (N95) | Consumables | 45 | Box | 50 | Low Stock | `null` |
| `"3"` | `MED-112` | Ibuprofen 400mg | Medicine | 820 | Tabs | 200 | Expiring Soon | `Batch B-778 expires in 12 days` |
| `"4"` | `MED-220` | Atorvastatin 20mg | Medicine | 12 | Tabs | 50 | Low Stock | `null` |
| `"5"` | `EQ-010` | Digital Thermometer | Equipment | 0 | pcs | 5 | Out of Stock | `null` |

These five rows cover **every status** and **every category**. Design table showed rows 1–3; row 4 is the Pharmacy low-stock card; row 5 proves Out of Stock + Equipment.

### Batches (so the computed stock matches the table)

| id | itemId | batchNumber | expiryDate | quantity |
|---|---|---|---|---|
| `b-1` | `"1"` | `B-441` | `2027-03-01` | 450 |
| `b-2` | `"2"` | `B-12` | `2027-01-15` | 45 |
| `b-3` | `"3"` | `B-778` | *(today + 12 days)* | 200 |
| `b-4` | `"3"` | `B-901` | `2027-04-15` | 620 |
| `b-5` | `"4"` | `B-55` | `2027-06-01` | 12 |

No batch for item `"5"` → `currentStock` 0 → `Out of Stock`.

For demo `expiryNote` on Ibuprofen, set `B-778.expiryDate` to **12 days from seed date** (design: `Batch B-778 expires in 12 days`).

Optional extra batch on Amoxicillin expiring in 30 days if you want the Pharmacy “Expiring in 30 days” card on that item; otherwise point the expiring alert at Ibuprofen.

### Transactions (panel under the table)

| id | itemId | itemName | type | quantity | batchNumber | performedBy | at |
|---|---|---|---|---|---|---|---|
| `t-1` | `"1"` | Amoxicillin 500mg | IN | 500 | B-441 | Inventory Officer | `2026-08-18T09:00:00.000Z` |
| `t-2` | `"2"` | Surgical Masks (N95) | OUT | 10 | B-12 | Inventory Officer | `2026-08-18T11:30:00.000Z` |
| `t-3` | `"3"` | Ibuprofen 400mg | ADJUSTMENT | -15 | B-778 | Inventory Officer | `2026-08-19T08:10:00.000Z` |

Displayed as:

```
2026-08-18 • IN • Amoxicillin 500mg • 500 • B-441 • Inventory Officer
2026-08-18 • OUT • Surgical Masks (N95) • 10 • B-12 • Inventory Officer
2026-08-19 • ADJUSTMENT • Ibuprofen 400mg • -15 • B-778 • Inventory Officer
```

KPI from a large catalog can stay at the design numbers (`1248` / `24` / `8`) if you seed that many rows. If you only seed the 5 demo items, return **real** counts (`totalUniqueItems: 5`, `lowStockAlerts: 2`, `expiringWithin30Days: 1`, `expiringBatchCount: 1`). Frontend will display whatever `stats` returns — do not hardcode `1,248` in the API.

---

## 14. Code prefixes

Generate `code` if the client omits it (create form may send it). Unique per clinic.

| category | Prefix | Example |
|---|---|---|
| `Medicine` | `MED-` | `MED-001` |
| `Consumables` | `CON-` | `CON-042` |
| `Equipment` | `EQ-` | `EQ-010` |

Zero-pad to 3+ digits. Do not reuse codes after delete (soft-delete preferred).

---

## 15. Failure envelope

Same as login / lab.

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Inventory item not found",
  "errors": "Not Found",
  "timestamp": "2026-08-19T00:00:00.000Z",
  "path": "/api/v1/inventory/items/99"
}
```

| Case | HTTP | message |
|---|---|---|
| Missing / invalid token | 401 | `Unauthorized` |
| No `inventory:view` / `inventory:manage` | 403 | `Forbidden` |
| Item not found | 404 | `Inventory item not found` |
| Duplicate code | 409 | `Item code already exists` |
| Bad stock move | 409 | `Insufficient stock` |
| Validation | 400 | field error in `message` |

---

## 16. Frontend mapping (no aliases if you follow this doc)

| UI | Backend key |
|---|---|
| Item Code | `code` |
| Item Name | `name` |
| Red subtitle under name | `expiryNote` |
| Category | `category` |
| Stock Level | `currentStock` + `unit` |
| Reorder Pt. | `reorderPoint` |
| Status badge | `status` |
| Edit target | `id` |
| Total Unique Items | `stats.totalUniqueItems` |
| +N this month | `stats.itemsAddedThisMonth` |
| Low Stock Alerts | `stats.lowStockAlerts` |
| Expiring &lt; 30 Days | `stats.expiringWithin30Days` |
| Across N batches | `stats.expiringBatchCount` |
| Transaction date | `at` (first 10 chars = `YYYY-MM-DD`) |
| Transaction type | `type` |
| Transaction item | `itemName` |
| Transaction qty | `quantity` |
| Transaction batch | `batchNumber` |
| Transaction user | `performedBy` |

---

## 17. What this page does **not** need

- Supplier master / purchase orders (notes string is enough on IN)
- Locations / bins / multi-warehouse (`TRANSFER` reserved only)
- Serial numbers for equipment
- Barcode scanning
- Print / export
- Nested `item` object on transactions (`itemName` snapshot is enough)
- Snake_case keys
