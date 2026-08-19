# Queue Module — Frontend Integration Contract

This is the confirmed backend contract for Queue Management. Frontend is wired to `GET` / `PATCH` / `POST /api/v1/queue` with no field renaming.

**Base URL:** `/api/v1`  
**Auth:** `Authorization: Bearer <accessToken>` on every call  
**Envelope:** `{ success, data, timestamp }` — frontend unwraps `response.data`  
**IDs:** strings (same as login), e.g. `"1"`  
**Frontend env:** `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`

---

## Page the backend is serving

**Route:** `/queue`  
**Title:** Queue Management  
**Description:** Real-time view of unified patient queue  
**Permission to open page:** `queue:view`  
**Permission to Call / Complete / Triage / create / route:** `queue:manage`

Roles that need these permissions:

| Role (`roleName`) | `queue:view` | `queue:manage` |
|---|---|---|
| `system_administrator` | yes | yes |
| `clinic_manager` | yes | yes |
| `receptionist` | yes | yes |
| `triage_nurse` | yes | yes |
| `doctor` | yes | no (view only) |
| other roles | no | no |

---

## 1. What is on the Queue page (full UI data)

### 1.1 Header actions

| Control | Current frontend | Backend |
|---|---|---|
| Filter | button only (not wired) | support query params on list (section 5) |
| Refresh | reloads list | `GET /queue` again |

### 1.2 KPI cards (3)

These are **part of the page**. Do not leave them as frontend constants.

| Card | Field in `summary` | How to compute | Design sample |
|---|---|---|---|
| TOTAL WAITING | `totalWaiting` | count of tickets where `status !== "Completed"` | `42` |
| AVERAGE WAIT TIME | `averageWaitMinutes` | average of `waitMinutes` for waiting tickets (not Completed) | `18` (shown as `18m`) |
| LONGEST WAIT | `longestWaitMinutes` | max `waitMinutes` among waiting tickets | `45` (shown as `45m`) |
| Longest wait hint | `longestWaitToken` | `token` of that longest ticket | `A102` (shown as `Token #A102`) |
| Waiting trend | `waitingChangePercent` | % change vs previous hour. Negative = down arrow (green) | `-12` → `12% vs last hr` |
| Avg wait trend | `averageWaitDeltaMinutes` | minutes vs clinic average. Negative = improved | `-5` → `5m vs avg` |

Wait time **over 30 minutes** is shown in error red on the table. Backend does not need a flag; frontend uses `waitMinutes > 30`.

### 1.3 Table columns (exactly these)

| Column | Frontend field | Notes |
|---|---|---|
| Token # | `token` | e.g. `OPD-042`, `LAB-108`, `TRG-012`, `PHR-88` |
| Patient Name | `patientName` | primary line |
| Patient subtitle | `patientId` | shown as `ID: {patientId.toUpperCase()}` |
| Department | `department` | see department list below |
| Status | `status` | exact enum strings, Title Case |
| Wait Time | `waitMinutes` | shown as `{waitMinutes}m` |
| Actions | derived from `status` + `department` | see section 4 |

### 1.4 Row actions the UI actually renders

| Condition | Button | API |
|---|---|---|
| `status === "Waiting"` | **Call** | `PATCH /queue/{id}/call` |
| `status === "Sample Collection"` | **Complete** | `PATCH /queue/{id}/complete` |
| `department === "Triage"` AND (`status === "Waiting"` OR `status === "In-Triage"`) | **Triage** | if Waiting: `PATCH /queue/{id}/start-triage`, then frontend navigates to `/triage?patientId=&queueId=&followUpId=&careCourseId=` |

No other action buttons are live on this page.

### 1.5 Footer

`Showing {tickets.length} of {totalWaiting} waiting patients`

Optional pagination later. Default: return **today’s active queue** in one list (no page required).

---

## 2. Queue ticket object — every field frontend uses

Return **camelCase**. Do not send snake_case unless you also send the camelCase key.

```ts
{
  id: string;                 // PK, string
  token: string;              // displayed Token #
  patientId: string;          // patient PK as string; also used to open Triage
  patientName: string;        // displayed name
  department: string;         // see allowed values
  service: string;            // used on Dashboard Live Queue; keep in sync
  status: QueueStatus;
  waitMinutes: number;        // integer minutes, computed server-side
  priority: QueuePriority;
  createdAt: string;          // ISO datetime
  careCourseId?: string;      // only for follow-up triage tickets
  followUpVisitId?: string;   // only for follow-up triage tickets
  scheduledAt?: string;       // ISO; when this ticket should appear
}
```

### 2.1 Field rules

| Field | Required | Type | Rules |
|---|---|---|---|
| `id` | yes | string | Unique. Frontend keys rows with this. |
| `token` | yes | string | Unique per clinic per calendar day. Prefix by department (see tokens). |
| `patientId` | yes | string | Same id as Patients API (`"1"`). Shown as `ID: 1`. Used as `?patientId=` on Triage. |
| `patientName` | yes | string | `firstName + lastName` (or `fullName`) at time of enqueue. |
| `department` | yes | string | Exact label from the department list. Not an id. |
| `service` | yes | string | Short service label, e.g. `Cardiology OPD`, `Triage`, `Sample Collection`. |
| `status` | yes | enum | Exact strings below. |
| `waitMinutes` | yes | integer | `floor((now - createdAt) / 60000)`. Recalculate on every GET. Do not store a stale number. For tickets not yet due (`scheduledAt` in the future), omit from list or return `0`. |
| `priority` | yes | enum | Used on Dashboard (Emergency = red dot). Queue table does not show it, but still return it. |
| `createdAt` | yes | ISO | When the patient entered this queue row. |
| `careCourseId` | no | string | Required when ticket is a scheduled follow-up triage visit. |
| `followUpVisitId` | no | string | Same. Frontend sends it to Triage as `followUpId`. |
| `scheduledAt` | no | ISO | Follow-up visit datetime. List endpoint must **hide** tickets with `scheduledAt` in the future. |

Password, staff, or nested patient objects are not required on this page. Keep the ticket flat.

### 2.2 Status enum (`QueueStatus`) — exact strings

```
Waiting | Called | In Progress | In-Triage | Sample Collection | Completed
```

| Status | Meaning | Typical department |
|---|---|---|
| `Waiting` | In line, not yet called | any |
| `Called` | Staff pressed Call | OPD / Pharmacy / etc. |
| `In Progress` | Being served (OPD consult, pharmacy dispense, etc.) | OPD / Pharmacy |
| `In-Triage` | Nurse opened Triage from this ticket | Triage |
| `Sample Collection` | Lab collection in progress | Laboratory |
| `Completed` | Done for this station. Still return it or omit; frontend treats it as **not waiting**. | any |

Spelling is strict: `In-Triage` with hyphen, `Sample Collection` with space, `In Progress` with space. Do not send `in_triage`, `IN_TRIAGE`, or `InTriage`.

### 2.3 Priority enum (`QueuePriority`) — exact strings

```
Emergency | Urgent | Standard
```

Map from triage priority:

| Triage priority | Queue `priority` |
|---|---|
| `Emergency` | `Emergency` |
| `Urgent` | `Urgent` |
| `Standard` | `Standard` |
| `Non-urgent` | `Standard` |

### 2.4 Departments the Queue UI knows

Frontend icon map (unknown names fall back to a generic icon):

| `department` | Icon |
|---|---|
| `Cardiology` | medical_services |
| `Laboratory` | biotech |
| `Triage` | health_and_safety |
| `Pharmacy` | medication |
| `Orthopedics` | orthopedics |

Also used in the clinic (send these exact labels if the patient is routed there):

`General Practice`, `Neurology`, `Pediatrics`

Do **not** send department ids (`7`) on the ticket. Send the display name.

### 2.5 Token format

Generate on create. Unique per day.

| Department | Token pattern | Examples |
|---|---|---|
| OPD / clinical dept | `OPD-{nnn}` | `OPD-042` |
| Laboratory | `LAB-{nnn}` | `LAB-108` |
| Triage (walk-in / first visit) | `TRG-{nnn}` | `TRG-012` |
| Triage follow-up | `TRG-FU-{n}` | `TRG-FU-1` |
| Pharmacy | `PHR-{nnn}` | `PHR-88` |

---

## 3. Suggested backend table

If the current table is missing columns, add them so the GET payload can be built without frontend mapping.

```
queue_tickets
  id                  PK, string/uuid  →  id
  token               varchar, unique per clinic+date  →  token
  patient_id          FK patients      →  patientId (stringify)
  patient_name        varchar          →  patientName (denormalized snapshot)
  department          varchar          →  department
  service             varchar          →  service
  status              enum             →  status
  priority            enum             →  priority
  created_at          timestamptz      →  createdAt
  called_at           timestamptz null
  completed_at        timestamptz null
  care_course_id      FK null          →  careCourseId
  follow_up_visit_id  FK null          →  followUpVisitId
  scheduled_at        timestamptz null →  scheduledAt
  clinic_id           FK (if multi-clinic)
```

`waitMinutes` is **not** a stored column. Compute it on read:

```
waitMinutes = max(0, floor( (now() - created_at) / 60 seconds ))
```

Default list filter:

- `scheduled_at IS NULL OR scheduled_at <= now()`
- prefer `status != 'Completed'` for the live board, **or** return completed too (frontend already filters them out of KPIs)

---

## 4. Status machine (backend must enforce)

```
create  →  Waiting
Waiting →  Called            (Call)
Waiting →  In-Triage         (Triage button, Triage department only)
In-Triage → Completed        (Triage page finishes; then a NEW OPD ticket is created)
Called → In Progress         (optional; other modules may set this)
Sample Collection → Completed
any active → Completed
route: any → Waiting + new department
```

Creating a ticket for a new station (after triage, after lab order, after prescription) is a **new row**, not an update of the old row. Complete the old ticket, then `POST /queue` for the next station.

---

## 5. Endpoints

All JSON. All authenticated.

### 5.1 List queue — `GET /api/v1/queue`

Used by: Queue page load + Refresh.

**Query (optional, for Filter later)**

| Param | Example | Rule |
|---|---|---|
| `department` | `Triage` | exact department label; omit = all |
| `status` | `Waiting` | exact status; omit = all active |
| `query` | `Eleanor` | search `token`, `patientName`, `patientId` |
| `page` | `1` | optional |
| `pageSize` | `50` | optional; default return full today list |

**Success 200**

Frontend will read `data.tickets` and `data.summary`.

```json
{
  "success": true,
  "data": {
    "tickets": [
      {
        "id": "12",
        "token": "OPD-042",
        "patientId": "1",
        "patientName": "Eleanor Vance",
        "department": "Cardiology",
        "service": "Cardiology OPD",
        "status": "Waiting",
        "waitMinutes": 42,
        "priority": "Urgent",
        "createdAt": "2026-08-19T08:18:00.000Z"
      },
      {
        "id": "13",
        "token": "LAB-108",
        "patientId": "2",
        "patientName": "Marcus Chen",
        "department": "Laboratory",
        "service": "Sample Collection",
        "status": "Sample Collection",
        "waitMinutes": 12,
        "priority": "Standard",
        "createdAt": "2026-08-19T08:48:00.000Z"
      },
      {
        "id": "14",
        "token": "TRG-012",
        "patientId": "3",
        "patientName": "Sarah Jenkins",
        "department": "Triage",
        "service": "Triage",
        "status": "In-Triage",
        "waitMinutes": 5,
        "priority": "Standard",
        "createdAt": "2026-08-19T08:55:00.000Z"
      },
      {
        "id": "15",
        "token": "PHR-88",
        "patientId": "4",
        "patientName": "Robert Wilson",
        "department": "Pharmacy",
        "service": "Pharmacy",
        "status": "Waiting",
        "waitMinutes": 22,
        "priority": "Standard",
        "createdAt": "2026-08-19T08:38:00.000Z"
      },
      {
        "id": "16",
        "token": "TRG-FU-1",
        "patientId": "1",
        "patientName": "Eleanor Shellstrop",
        "department": "Triage",
        "service": "Triage",
        "status": "Waiting",
        "waitMinutes": 8,
        "priority": "Standard",
        "createdAt": "2026-08-19T08:52:00.000Z",
        "careCourseId": "21",
        "followUpVisitId": "31",
        "scheduledAt": "2026-08-19T08:52:00.000Z"
      }
    ],
    "summary": {
      "totalWaiting": 4,
      "averageWaitMinutes": 18,
      "longestWaitMinutes": 42,
      "longestWaitToken": "OPD-042",
      "waitingChangePercent": -12,
      "averageWaitDeltaMinutes": -5
    }
  },
  "timestamp": "2026-08-19T09:00:00.000Z"
}
```

`summary.totalWaiting` = tickets in the response (or in the full today set) whose `status` is not `Completed`.

If query params `page` / `pageSize` are used, also add:

```json
{
  "total": 42,
  "page": 1,
  "pageSize": 20,
  "pageCount": 3
}
```

at the same level as `tickets` **or** as envelope siblings. Frontend paginated unwrap already understands `data` + `total` + `page` + `pageSize` + `pageCount`.

### 5.2 Create ticket(s) — `POST /api/v1/queue`

Used by: patient check-in / walk-in, triage completion (route to OPD), lab/pharmacy routing, N-day follow-up scheduling.

**Headers:** `Content-Type: application/json`

Accept either one object or `{ "tickets": [ ... ] }`.

```json
{
  "patientId": "1",
  "department": "Triage",
  "service": "Triage",
  "priority": "Standard",
  "careCourseId": "21",
  "followUpVisitId": "31",
  "scheduledAt": "2026-08-20T08:00:00.000Z",
  "doctorId": "4"
}
```

`doctorId` is optional. Send it when routing to `{department} OPD` after triage (or appointment check-in) so the consultation is created for that doctor.

If `doctorId` is omitted on an OPD ticket, backend **must still assign** a doctor in that department (on-duty, then least waiting today). Never create an OPD consultation with null `doctorId`. See [OPD_BACKEND_INTEGRATION.md](./OPD_BACKEND_INTEGRATION.md) section 11.

Backend generates `id`, `token`, `patientName` (from patient), `status: "Waiting"`, `createdAt`.

**Success 201** — return the created ticket (or array) in `data`, same shape as list items.

### 5.3 Call patient — `PATCH /api/v1/queue/{id}/call`

Used by: **Call** button (`status` must be `Waiting`).

No body required.

**Success 200** — return the updated ticket in `data`:

```json
{
  "success": true,
  "data": {
    "id": "12",
    "token": "OPD-042",
    "patientId": "1",
    "patientName": "Eleanor Vance",
    "department": "Cardiology",
    "service": "Cardiology OPD",
    "status": "Called",
    "waitMinutes": 42,
    "priority": "Urgent",
    "createdAt": "2026-08-19T08:18:00.000Z"
  },
  "timestamp": "2026-08-19T09:00:12.000Z"
}
```

Frontend toast: `Patient called`, then reloads the list.

### 5.4 Start triage — `PATCH /api/v1/queue/{id}/start-triage`

Used by: **Triage** button when `status === "Waiting"` and `department === "Triage"`.

No body required. Set `status` to `In-Triage`.

**Success 200** — return the updated ticket in `data` (same object as list item, `status: "In-Triage"`).

Frontend then navigates to:

```
/triage?patientId={patientId}&queueId={id}&followUpId={followUpVisitId}&careCourseId={careCourseId}
```

`followUpId` / `careCourseId` query params are omitted when those fields are null.

### 5.5 Complete ticket — `PATCH /api/v1/queue/{id}/complete`

Used by:

- **Complete** on `Sample Collection` rows
- Triage page after vitals are saved (`queueId` from the URL)

No body required. Set `status` to `Completed`.

**Success 200**

```json
{
  "success": true,
  "data": true,
  "timestamp": "2026-08-19T09:01:00.000Z"
}
```

`data: true` or the updated ticket are both fine. Frontend does not read fields after complete; it reloads the list.

### 5.6 Route to another department — `PATCH /api/v1/queue/{id}/route`

Exists in frontend service (not a button on the current page; design had **Route** on In-Triage). Implement it so Triage/OPD can move a patient without creating a duplicate row, **or** prefer complete-old + create-new (section 4). If you implement route:

```json
{
  "department": "Cardiology"
}
```

Set `department` to the new value, `status` back to `Waiting`, regenerate `token`/`service` if needed.

**Success 200** — `{ "success": true, "data": true }` or the updated ticket.

---

## 6. Failure responses

Same envelope as login.

| Case | HTTP | `message` |
|---|---|---|
| Missing / invalid token | 401 | `Unauthorized` |
| No `queue:view` / `queue:manage` | 403 | `Forbidden` |
| Ticket not found | 404 | `Queue ticket not found` |
| Illegal status transition (Call on non-Waiting, etc.) | 409 | `Invalid queue status transition` |
| Validation (unknown department/status) | 400 | field error in `message` |

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Queue ticket not found",
  "errors": "Not Found",
  "timestamp": "2026-08-19T09:02:00.000Z",
  "path": "/api/v1/queue/99/call"
}
```

Frontend Queue page load error string: `Unable to load queue. Try again.` Action errors currently toast success only; still return a clear `message`.

---

## 7. How tickets get created (other modules)

The Queue page does not register patients. Other modules insert rows. Backend should create tickets in these cases so `/queue` is not empty.

| Event | `department` | `service` | `status` | Extra fields |
|---|---|---|---|---|
| Walk-in / reception check-in | `Triage` | `Triage` | `Waiting` | — |
| Appointment check-in | `Triage` or booked dept | booked service | `Waiting` | — |
| Triage completed (first visit) | patient clinical dept, default `Cardiology` | `{department} OPD` | `Waiting` | `priority` from triage; `doctorId` if nurse picked one, else backend assigns |
| Follow-up course started | `Triage` (one ticket per future visit) | `Triage` | `Waiting` | `careCourseId`, `followUpVisitId`, `scheduledAt` |
| Follow-up triage completed | patient clinical dept | `{department} OPD` | `Waiting` | — |
| Lab order ready for collection | `Laboratory` | `Sample Collection` | `Sample Collection` or `Waiting` | — |
| Prescription ready to dispense | `Pharmacy` | `Pharmacy` | `Waiting` | — |

Do **not** show future follow-up tickets until `scheduledAt <= now`.

---

## 8. Seed / example rows (give QA something to open `/queue`)

Use these exact statuses so every action button can be tested.

| token | patientName | patientId | department | status | waitMinutes | priority | service |
|---|---|---|---|---|---|---|---|
| `OPD-042` | Eleanor Vance | `1` | Cardiology | Waiting | 42 | Urgent | Cardiology OPD |
| `LAB-108` | Marcus Chen | `2` | Laboratory | Sample Collection | 12 | Standard | Sample Collection |
| `TRG-012` | Sarah Jenkins | `3` | Triage | In-Triage | 5 | Standard | Triage |
| `PHR-88` | Robert Wilson | `4` | Pharmacy | Waiting | 22 | Standard | Pharmacy |
| `OPD-043` | Demo Patient | `5` | Orthopedics | Waiting | 9 | Standard | Orthopedics OPD |

Expected KPI from the first four waiting/active design rows: longest wait token `OPD-042` at `42m`.

---

## 9. Dashboard Live Queue (same objects)

Dashboard “Live Queue” uses the **same ticket fields** (first 4 rows):

`patientId`, `patientName`, `service`, `waitMinutes`, `status`, `priority`

`priority === "Emergency"` shows a red dot. Returning `priority` on every ticket covers both pages.

---

## 10. Frontend mapping (no aliases needed if you follow this doc)

| UI | Backend key |
|---|---|
| Token # | `token` |
| Patient Name | `patientName` |
| ID: … | `patientId` |
| Department | `department` |
| Status badge | `status` |
| Wait Time | `waitMinutes` |
| Call / Complete / Triage target | `id` |
| Triage URL patient | `patientId` |
| Triage URL queue | `id` → query `queueId` |
| Triage URL follow-up | `followUpVisitId` → query `followUpId` |
| Triage URL course | `careCourseId` |
| TOTAL WAITING | `summary.totalWaiting` |
| AVERAGE WAIT TIME | `summary.averageWaitMinutes` |
| LONGEST WAIT | `summary.longestWaitMinutes` |
| Token # under longest | `summary.longestWaitToken` |
| 12% vs last hr | `summary.waitingChangePercent` |
| 5m vs avg | `summary.averageWaitDeltaMinutes` |

---

## 11. Checklist (confirmed)

| Item | Backend confirmation |
|---|---|
| List URL | `GET http://localhost:3000/api/v1/queue` |
| Envelope | `{ success, data, timestamp }` — frontend reads `response.data` |
| List payload | `data.tickets` and `data.summary` |
| IDs | strings (`"1"`) |
| Permissions | colon style `queue:view` / `queue:manage` |
| Status strings | exact: `Waiting`, `Called`, `In Progress`, `In-Triage`, `Sample Collection`, `Completed` |
| Priority strings | exact: `Emergency`, `Urgent`, `Standard` |
| `waitMinutes` | computed on every GET; not stored |
| Future follow-ups | hidden while `scheduledAt` is in the future |
| Seed | `OPD-042`, `LAB-108`, `TRG-012`, `PHR-88`, `OPD-043` |

Frontend service: `src/services/queue.service.ts` (`queueService.list` / `call` / `startTriage` / `complete` / `create` / `route`).

QA login: `admin` / `Admin@123`. After `npx prisma migrate deploy` and `npm run seed`, `GET /api/v1/queue` is not empty.
