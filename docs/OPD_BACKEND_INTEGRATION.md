# OPD Module — Frontend Integration Contract

This is the **frontend source of truth** for the OPD (Outpatient Department) page. Backend matches these request/response shapes. Field names are not renamed for the frontend.

Same conventions as [LOGIN_BACKEND_INTEGRATION.md](./LOGIN_BACKEND_INTEGRATION.md).

**Frontend route:** `/consultations` (sidebar label: **OPD**)  
**Base URL:** `/api/v1`  
**Auth:** `Authorization: Bearer <accessToken>` on every call  
**Envelope:** `{ success, data, timestamp }` — frontend reads `response.data`  
**IDs:** strings (same as login user `id`, e.g. `"1"`)  
**JSON:** camelCase  
**Permissions:** `opd:view` (open the page), `opd:manage` (save, prescribe, request lab, end consult)

Frontend env: `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`

---

## Backend confirmation

| Item | Backend |
|---|---|
| Queue | `GET /api/v1/opd/consultations` |
| Workspace | `GET /api/v1/opd/consultations/:id` |
| Auto-save | `PATCH /api/v1/opd/consultations/:id` |
| Start consult | `POST /api/v1/opd/consultations/:id/start` — 409 if this doctor already has another `In Consult` |
| End consult | `POST /api/v1/opd/consultations/:id/complete` |
| ICD-10 | `GET /api/v1/icd10?q=` |
| Medicines | `GET /api/v1/pharmacy/medicines?q=` |
| Create Rx | `POST /api/v1/opd/consultations/:id/prescriptions` |
| List Rx | `GET /api/v1/opd/consultations/:id/prescriptions` |
| Lab tests | `GET /api/v1/laboratory/tests?q=` |
| Create lab order | `POST /api/v1/opd/consultations/:id/lab-orders` |
| List lab orders | `GET /api/v1/opd/consultations/:id/lab-orders` |
| Patient history | `GET /api/v1/patients/:patientId/history` |
| Envelope | `{ success, data, timestamp }` |
| IDs | strings (`"1"`, same as login) |
| Permissions | `opd:view`, `opd:manage` (colon form in JWT) |
| Seed doctor | `doctor` / `Admin@123` |
| Consultation created | when triage routes to OPD, and when an OPD appointment is checked in |

Doctor role already includes `opd:view` and `opd:manage`. System Admin bypasses checks. Frontend also accepts `opd.view`.

---

## Section 0 — What the OPD page shows (full UI inventory)

The page is a 30/70 split.

### Left panel — Doctor’s Queue

| UI label | Data field | Type | Example |
|---|---|---|---|
| Patients Waiting (count) | `status !== "Completed"` count | number | `12` |
| Patient name | `patientName` | string | `"Robert Chen"` |
| Patient ID / MRN | `mrn` | string | `"MRN-2026-0001"` |
| Age | `age` | number | `45` |
| Gender (first letter) | `gender[0]` | `"M"` / `"F"` / `"O"` | `"M"` |
| Status badge | `status` | see enum | `"IN CONSULT"` or `"WAITING"` |
| Appointment / slot time | `appointmentTime` | string | `"10:15 AM"` |
| Alert (optional, red) | `alert` | string \| null | `"High BP Alert"` |

Queue list **must not include** `Completed` visits in the waiting count. Completed rows may be omitted from the list entirely.

Status badge mapping:

| Backend `status` | Badge text |
|---|---|
| `In Consult` | `IN CONSULT` |
| `Waiting` | `WAITING` |
| `Completed` | do not show in queue (or hide) |

### Right panel — Patient header

| UI label | Data field | Type | Example |
|---|---|---|---|
| Avatar initials | computed from `patientName` | string | `"RC"` |
| Full name | `patientName` | string | `"Robert Chen"` |
| Patient ID | `mrn` | string | `"MRN-2026-0001"` |
| DOB | `dateOfBirth` | `YYYY-MM-DD` | `"1978-05-12"` |
| Age | `age` | number | `45` |
| Gender | `gender` | `"Male"` \| `"Female"` \| `"Other"` | `"Male"` |
| Visit / service type | `visitType` | string | `"General Checkup"` |
| History button | `GET /patients/:patientId/history` | — | patient chart |
| END CONSULT | `POST .../complete` | — | marks visit complete |

### Vitals bar (read-only, from latest triage)

| UI label | Data field | Type | Example | Alert rule |
|---|---|---|---|---|
| BP (mmHg) | `vitals.bloodPressure` | string | `"145/90"` | highlight red when `vitals.flags.bloodPressure` is true **or** `alert` is set |
| HR (bpm) | `vitals.heartRate` | number | `78` | optional flag |
| Temp (°C) | `vitals.temperature` | number | `36.8` | optional flag |
| SpO2 (%) | `vitals.spo2` | number | `98` | optional flag |
| Wt (kg) | `vitals.weightKg` | number | `82.5` | optional flag |

Missing vital → frontend shows `—`.

### Tabs

1. **CONSULTATION** — implemented now (must work on first integration)
2. **PRESCRIPTION** — tab exists; backend supports create/list
3. **LABORATORY REQUEST** — tab exists; backend supports create/list

### CONSULTATION tab fields (editable)

| UI label | Data field | Type | Required to complete? |
|---|---|---|---|
| Presenting Complaints & History | `chiefComplaint` | string | yes |
| Physical Examination | `physicalExamination` | string | no |
| Diagnosis (ICD-10) search | search against ICD catalog | — | — |
| Selected diagnoses (chips) | `diagnoses[]` | `{ code, description }` | at least one recommended |
| Treatment Plan & Instructions | `treatmentPlan` | string | no |
| Quick Internal Notes | `clinicalNotes` | string | no (internal only, not printed) |

Type also has `historyOfPresentIllness`. Frontend currently writes complaints + history into `chiefComplaint`. Backend may store both; if only one is returned, return it as `chiefComplaint`.

### Actions

| UI action | API |
|---|---|
| Open queue | `GET /opd/consultations` |
| Select patient | `GET /opd/consultations/:id` (or use list item) |
| Auto-save any consultation field | `PATCH /opd/consultations/:id` |
| Add / remove ICD diagnosis | included in PATCH `diagnoses` |
| End Consult | `POST /opd/consultations/:id/complete` |
| Patient history | `GET /patients/:patientId/history` |
| Create prescription | `POST /opd/consultations/:id/prescriptions` |
| Create lab request | `POST /opd/consultations/:id/lab-orders` |

---

## 1. Endpoints the frontend will call

All under `/api/v1`. All require Bearer token.

| Method | Path | Permission | Purpose |
|---|---|---|---|
| `GET` | `/opd/consultations` | `opd:view` | Doctor’s queue for the logged-in doctor (today) |
| `GET` | `/opd/consultations/:id` | `opd:view` | Full consultation workspace |
| `PATCH` | `/opd/consultations/:id` | `opd:manage` | Save draft (notes, diagnoses, plan) |
| `POST` | `/opd/consultations/:id/start` | `opd:manage` | Mark `Waiting` → `In Consult` when doctor opens the card |
| `POST` | `/opd/consultations/:id/complete` | `opd:manage` | End consult |
| `GET` | `/icd10?q=` | `opd:view` | ICD-10 search for diagnosis chips |
| `GET` | `/pharmacy/medicines?q=` | `opd:view` | Medicine catalog for Prescription tab |
| `POST` | `/opd/consultations/:id/prescriptions` | `opd:manage` | Send prescription to pharmacy |
| `GET` | `/opd/consultations/:id/prescriptions` | `opd:view` | Prescriptions already created on this visit |
| `GET` | `/laboratory/tests?q=` | `opd:view` | Lab test catalog for Laboratory Request tab |
| `POST` | `/opd/consultations/:id/lab-orders` | `opd:manage` | Send lab order |
| `GET` | `/opd/consultations/:id/lab-orders` | `opd:view` | Lab orders already created on this visit |
| `GET` | `/patients/:patientId/history` | `patients:view` | History button |

Query params for list:

```
GET /opd/consultations?status=Waiting,In Consult&date=2026-08-19
```

Frontend does **not** send `doctorId`. Backend scopes the list from the JWT user.

- Default: today’s visits where `doctorId` = **logged-in doctor**, statuses `Waiting` and `In Consult`.
- Do **not** return `Completed` in the default queue.
- Do **not** return other doctors’ patients. Dr A never sees Dr B’s queue.
- Many patients may be `Waiting` for the same doctor. At most **one** row may be `In Consult` for that doctor.
- Optional: System Admin / Clinic Manager may see all doctors (not required for the doctor role).

---

## 1.1 Per-doctor queue and one In Consult (required)

| Rule | Backend |
|---|---|
| One queue per doctor | `GET /opd/consultations` filters `doctor_id = current user id` |
| Waiting list | several rows with `status: "Waiting"` are allowed |
| One room at a time | at most one row with `status: "In Consult"` per doctor per day |
| Start while busy | `POST .../start` on a **different** Waiting patient → **409** `Finish the current consultation before starting another` |
| Same row already In Consult | 200, unchanged (idempotent) |
| End then start | after `POST .../complete`, the next Waiting patient may be started |

Walk-ins and booked appointments both create `Waiting` rows even if that doctor is already In Consult. They sit in the waiting list until the current consult is ended.

---

## 2. Consultation object (full record)

This is the main payload. Every field below is used (or will be used) by the OPD page.

```json
{
  "id": "1",
  "visitId": "1",
  "queueTicketId": "1",
  "appointmentId": "12",
  "patientId": "1",
  "patientName": "Robert Chen",
  "mrn": "MRN-2026-0001",
  "cardNumber": "PCN-2026000001",
  "age": 45,
  "gender": "Male",
  "dateOfBirth": "1978-05-12",
  "visitType": "General Checkup",
  "department": "Cardiology",
  "doctorId": "4",
  "doctorName": "Doctor",
  "consultationDate": "2026-08-19",
  "appointmentTime": "10:15 AM",
  "status": "In Consult",
  "alert": "High BP Alert",
  "allergies": ["Penicillin"],
  "chiefComplaint": "Headache and elevated blood pressure for 3 days.",
  "historyOfPresentIllness": "Symptoms started after missed antihypertensive dose.",
  "physicalExamination": "Chest clear. No edema. Fundi not examined.",
  "diagnoses": [
    {
      "code": "I10",
      "description": "Essential (primary) hypertension"
    }
  ],
  "treatmentPlan": "Restart Amlodipine. Low-salt diet. Recheck BP in 2 weeks.",
  "clinicalNotes": "Internal: discuss adherence at next visit.",
  "vitals": {
    "bloodPressure": "145/90",
    "heartRate": 78,
    "temperature": 36.8,
    "spo2": 98,
    "weightKg": 82.5,
    "heightCm": 175,
    "bmi": 26.9,
    "painScore": 2,
    "flags": {
      "bloodPressure": true,
      "heartRate": false,
      "temperature": false,
      "spo2": false,
      "weightKg": false
    }
  },
  "startedAt": "2026-08-19T07:16:00.000Z",
  "completedAt": null,
  "createdAt": "2026-08-19T07:00:00.000Z",
  "updatedAt": "2026-08-19T07:20:00.000Z"
}
```

IDs are stringified integers (same as login `"id": "1"`), not prefixed tokens like `"c-1001"`.

### Field dictionary

| JSON key | Suggested DB column | Type | Required | Notes |
|---|---|---|---|---|
| `id` | `consultations.id` | string | yes | PK |
| `visitId` | `visit_id` | string | yes | FK visits |
| `queueTicketId` | `queue_ticket_id` | string | no | OPD queue token link |
| `appointmentId` | `appointment_id` | string | no | if booked appointment |
| `patientId` | `patient_id` | string | yes | FK patients |
| `patientName` | denormalized or join | string | yes | `firstName + lastName` |
| `mrn` | join patients | string | yes | medical record number, shown as Patient ID |
| `cardNumber` | join patients | string | no | clinic card |
| `age` | computed from DOB | number | yes | years |
| `gender` | join patients | `"Male"` \| `"Female"` \| `"Other"` | yes | exact strings |
| `dateOfBirth` | join patients | `YYYY-MM-DD` | yes | |
| `visitType` | `visit_type` | string | yes | `"Consultation"` \| `"Follow-up"` \| `"Routine Check"` \| `"General Checkup"` |
| `department` | `department` | string | yes | e.g. `"Cardiology"` |
| `doctorId` | `doctor_id` | string | yes | logged-in doctor |
| `doctorName` | denormalized | string | yes | |
| `consultationDate` | `consultation_date` | `YYYY-MM-DD` | yes | used by OPD Turnout reports |
| `appointmentTime` | `appointment_time` | string | yes | display `"10:15 AM"` |
| `status` | `status` | enum | yes | `"Waiting"` \| `"In Consult"` \| `"Completed"` |
| `alert` | `alert` or computed | string \| null | no | shown in red on queue card |
| `allergies` | join patients | string[] | yes | empty array if none |
| `chiefComplaint` | `chief_complaint` | text | no | Presenting Complaints & History |
| `historyOfPresentIllness` | `history_of_present_illness` | text | no | optional extra |
| `physicalExamination` | `physical_examination` | text | no | |
| `diagnoses` | child table | array | yes | empty `[]` until selected |
| `treatmentPlan` | `treatment_plan` | text | no | |
| `clinicalNotes` | `clinical_notes` | text | no | **internal only** — do not print on patient documents |
| `vitals` | from latest triage | object | yes | snapshot at consult time |
| `startedAt` | timestamptz | ISO | no | when status became `In Consult` |
| `completedAt` | timestamptz | ISO | no | when ended |
| `createdAt` | timestamptz | ISO | yes | |
| `updatedAt` | timestamptz | ISO | yes | |

### Diagnoses child object

| JSON key | Type | Required | Example |
|---|---|---|---|
| `code` | string | yes | `"I10"` |
| `description` | string | yes | `"Essential (primary) hypertension"` |

Stored as `consultation_diagnoses (consultation_id, icd_code, description)`.

### Enums (exact strings)

**`status`:** `Waiting` | `In Consult` | `Completed`

**`gender`:** `Male` | `Female` | `Other`

**`visitType`** (align with appointments): `Consultation` | `Follow-up` | `Routine Check` | `General Checkup`

---

## 3. `GET /opd/consultations` — Doctor’s Queue

**Headers:** `Authorization: Bearer <accessToken>`

### Success 200

```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "visitId": "1",
      "patientId": "1",
      "patientName": "Robert Chen",
      "mrn": "MRN-2026-0001",
      "age": 45,
      "gender": "Male",
      "dateOfBirth": "1978-05-12",
      "visitType": "General Checkup",
      "department": "Cardiology",
      "appointmentTime": "10:15 AM",
      "status": "In Consult",
      "alert": null,
      "allergies": ["Penicillin"],
      "chiefComplaint": "Headache and elevated blood pressure for 3 days.",
      "physicalExamination": "Chest clear.",
      "diagnoses": [{ "code": "I10", "description": "Essential (primary) hypertension" }],
      "treatmentPlan": "Restart Amlodipine.",
      "clinicalNotes": "",
      "vitals": {
        "bloodPressure": "145/90",
        "heartRate": 78,
        "temperature": 36.8,
        "spo2": 98,
        "weightKg": 82.5,
        "heightCm": 175,
        "bmi": 26.9,
        "painScore": 2,
        "flags": { "bloodPressure": true }
      }
    }
  ],
  "timestamp": "2026-08-19T07:20:00.000Z"
}
```

List items include the **full consultation object** (not a slim DTO). Selecting a queue card uses the same shape with no extra fetch required. `GET /opd/consultations/:id` is still required for refresh.

Sort: Emergency/Urgent triage priority first, then `In Consult`, then `Waiting` by `appointmentTime` ascending.

---

## 4. `GET /opd/consultations/:id`

Same object as one list item. 404 if not found.

```json
{
  "success": true,
  "data": { "...full consultation object..." },
  "timestamp": "2026-08-19T07:20:00.000Z"
}
```

---

## 5. `PATCH /opd/consultations/:id` — auto-save

Frontend sends **only changed fields**. Backend merges and returns the **full** consultation.

### Request

```json
{
  "chiefComplaint": "Headache and elevated blood pressure for 3 days.",
  "physicalExamination": "Chest clear. No edema.",
  "diagnoses": [
    { "code": "I10", "description": "Essential (primary) hypertension" },
    { "code": "E11.9", "description": "Type 2 diabetes mellitus without complications" }
  ],
  "treatmentPlan": "Restart Amlodipine. Low-salt diet.",
  "clinicalNotes": "Discuss adherence next visit."
}
```

Allowed patch keys: `chiefComplaint`, `historyOfPresentIllness`, `physicalExamination`, `diagnoses`, `treatmentPlan`, `clinicalNotes`.

`diagnoses` is a **full replace** of the list (not a delta). Empty array `[]` means all diagnoses removed.

### Success 200

Return the full consultation object inside `data` (same as GET).

| Case | HTTP | message |
|---|---|---|
| Not found | 404 | `Consultation not found` |
| Already completed | 409 | `Consultation is already completed` |
| Forbidden | 403 | `You do not have permission to update this consultation` |

---

## 6. `POST /opd/consultations/:id/start`

Called when the doctor opens a `Waiting` patient.

**Body:** none (or `{}`)

Sets `status` = `"In Consult"`, `startedAt` = now. Returns full consultation.

**One In Consult per doctor:** before updating, if this doctor already has a **different** consultation today with `status: "In Consult"`, do **not** start the new one.

If this same row is already `In Consult`, return 200 with the same record (idempotent).

### Success 200

`data` is the full consultation (`status: "In Consult"`).

### Failure

| Case | HTTP | message |
|---|---|---|
| Not found | 404 | `Consultation not found` |
| Already completed | 409 | `Consultation is already completed` |
| Another patient already In Consult for this doctor | 409 | `Finish the current consultation before starting another` |
| Forbidden | 403 | `You do not have permission to update this consultation` |

```json
{
  "success": false,
  "statusCode": 409,
  "message": "Finish the current consultation before starting another",
  "errors": "Conflict",
  "timestamp": "2026-08-19T07:20:00.000Z",
  "path": "/api/v1/opd/consultations/2/start"
}
```

Frontend toasts `message` and keeps the current In Consult patient open.

---

## 7. `POST /opd/consultations/:id/complete` — END CONSULT

**Body:** none (or `{}`)

Backend must:

1. Set `status` = `"Completed"`, `completedAt` = now.
2. Close the linked OPD queue ticket (`Completed`).
3. Set visit status to `"Completed"` (or keep open if unpaid lab/pharmacy invoices remain — then visit stays in downstream queues).
4. If prescriptions exist with status `Pending`, they become available to cashier/pharmacy after billing rules.
5. If lab orders exist with status `Pending`, they become available to laboratory after authorization/billing rules.

### Success 200

```json
{
  "success": true,
  "data": {
    "id": "1",
    "status": "Completed",
    "completedAt": "2026-08-19T07:45:00.000Z"
  },
  "timestamp": "2026-08-19T07:45:00.123Z"
}
```

Frontend then reloads `GET /opd/consultations` and selects the first remaining patient.

| Case | HTTP | message |
|---|---|---|
| Not found | 404 | `Consultation not found` |
| Already completed | 409 | `Consultation is already completed` |

Frontend confirmation copy: *“The visit will be marked complete and the patient can proceed to lab, pharmacy, or billing.”*

---

## 8. ICD-10 catalog — `GET /icd10?q=`

Frontend currently ships a small local list. Backend owns the catalog so search is complete.

```
GET /icd10?q=hyper
```

### Success 200

```json
{
  "success": true,
  "data": [
    { "code": "I10", "description": "Essential (primary) hypertension" },
    { "code": "I11.9", "description": "Hypertensive heart disease without heart failure" }
  ],
  "timestamp": "2026-08-19T07:20:00.000Z"
}
```

Minimum seed the UI already uses (must exist):

| code | description |
|---|---|
| `I10` | Essential (primary) hypertension |
| `E11.9` | Type 2 diabetes mellitus without complications |
| `J06.9` | Acute upper respiratory infection, unspecified |
| `M54.5` | Low back pain |
| `K21.0` | Gastro-esophageal reflux disease with esophagitis |

Table: `icd10_codes (code PK, description)`.

---

## 9. Prescription tab — create from OPD

Tab is on the OPD page. Backend accepts this payload even if the UI is still being wired.

### `GET /pharmacy/medicines?q=`

```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "code": "MED-001",
      "name": "Amlodipine",
      "strength": "5mg",
      "form": "Tablet",
      "stock": 120
    }
  ]
}
```

### `POST /opd/consultations/:id/prescriptions`

```json
{
  "priority": "Standard",
  "items": [
    {
      "medicineId": "1",
      "name": "Amlodipine 5mg",
      "dosage": "1 Tab, PO, Daily",
      "duration": "30 days",
      "quantity": 30,
      "instructions": "Take in the morning"
    }
  ]
}
```

| Field | Type | Required |
|---|---|---|
| `priority` | `"High Priority"` \| `"Standard"` | yes |
| `items[].medicineId` | string | yes |
| `items[].name` | string | yes |
| `items[].dosage` | string | yes |
| `items[].duration` | string | yes |
| `items[].quantity` | number | yes |
| `items[].instructions` | string | no |

### Success 201 — object Pharmacy page already consumes

```json
{
  "success": true,
  "data": {
    "id": "1",
    "consultationId": "1",
    "visitId": "1",
    "patientId": "1",
    "patientName": "Robert Chen",
    "mrn": "MRN-2026-0001",
    "age": 45,
    "gender": "Male",
    "allergies": ["Penicillin"],
    "prescribedBy": "Doctor",
    "department": "Cardiology",
    "prescribedAt": "2026-08-19T07:30:00.000Z",
    "status": "Pending",
    "priority": "Standard",
    "items": [
      {
        "medicineId": "1",
        "name": "Amlodipine 5mg",
        "dosage": "1 Tab, PO, Daily",
        "duration": "30 days",
        "quantity": 30,
        "stock": 120,
        "dispensed": false
      }
    ],
    "pharmacistNote": null
  }
}
```

**Prescription `status`:** `Pending` → `Authorized` → `Dispensing` → `Dispensed`

New OPD prescriptions start as `"Pending"` (billing/authorization). After payment they become `"Authorized"` and appear in Pharmacy.

---

## 10. Laboratory Request tab — create from OPD

### `GET /laboratory/tests?q=`

```json
{
  "success": true,
  "data": [
    {
      "id": "lt-cbc",
      "code": "CBC",
      "name": "Complete Blood Count",
      "category": "Hematology",
      "price": 250
    },
    {
      "id": "lt-fbs",
      "code": "FBS",
      "name": "Fasting Blood Sugar",
      "category": "Chemistry",
      "price": 80
    }
  ]
}
```

Lab catalog `id` is the test `publicId` (e.g. `lt-cbc`). Numeric string IDs are also accepted.

### `POST /opd/consultations/:id/lab-orders`

```json
{
  "priority": "Routine",
  "clinicalNotes": "Uncontrolled BP, rule out secondary causes",
  "tests": [
    { "id": "lt-cbc", "code": "CBC", "name": "Complete Blood Count" },
    { "id": "lt-fbs", "code": "FBS", "name": "Fasting Blood Sugar" }
  ]
}
```

**Lab `priority`:** `STAT` → `Urgent` → `Routine`  
**Lab `status`:** `Pending` → `Authorized` → `Collected` → `Processing` → `Verified` → `Released`

### Success 201 — object Lab page already consumes

```json
{
  "success": true,
  "data": {
    "id": "lab-1",
    "orderNo": "LAB-2026-0001",
    "consultationId": "1",
    "visitId": "1",
    "patientId": "1",
    "patientName": "Robert Chen",
    "patientMeta": "MRN-2026-0001 • 45 Y • M",
    "tests": ["Complete Blood Count", "Fasting Blood Sugar"],
    "status": "Pending",
    "priority": "Routine",
    "orderedBy": "Doctor",
    "orderedAt": "2026-08-19T07:32:00.000Z",
    "collectedAt": null,
    "results": [],
    "technicianNotes": null
  }
}
```

`tests` is `string[]` of test **names** (Lab table column “Test Type”). Test IDs are kept internally.

New OPD lab orders start as `"Pending"` until authorized/paid, then `"Authorized"` for Laboratory.

---

## 11. When to create a consultation row (critical)

Triage currently routes the patient into the **OPD queue**. Backend also creates the consultation record at that moment, otherwise the OPD page has an empty queue.

Create a consultation when any of these happen:

1. Triage is completed and patient is routed to `{department} OPD`.
2. A booked appointment is checked in for an OPD doctor.
3. A follow-up care-course visit is routed to OPD after triage.

Every consultation **must** have a `doctorId`. That is how each doctor gets their own list.

### How to set `doctorId`

| Source | `doctorId` |
|---|---|
| Booked appointment check-in | The appointment’s `doctorId` (reception already sends it on `POST /appointments`) |
| Walk-in / triage complete | Optional `doctorId` on `POST /queue` if the nurse sent one. If omitted (current Triage page), **backend assigns** a doctor in that department: on-duty for today, then least number of today’s `Waiting` + `In Consult` rows (round-robin). Never leave `doctorId` null. |
| Follow-up after triage | Same assignment as walk-in, or the original course doctor if stored |

Do **not** put walk-ins on a shared clinic-wide OPD list. After assignment, the row appears only on that doctor’s `GET /opd/consultations`.

New rows always start as `Waiting`, even if that doctor already has someone `In Consult`. They wait in that doctor’s list until the current consult is ended.

Initial row:

| Field | Value |
|---|---|
| `status` | `"Waiting"` |
| `doctorId` | assigned OPD doctor (never null) |
| `doctorName` | snapshot of that user’s display name |
| `vitals` | copy from the triage record just completed |
| `alert` | set if vitals are abnormal (e.g. high BP) or nurse flagged |
| `allergies` | copy from patient |
| `chiefComplaint` | may prefill from triage `reasonForVisit` |
| `diagnoses` | `[]` |
| notes / exam / plan | empty |

Copy vitals from triage (`bloodPressure`, `heartRate`, `temperature`, `spo2`, `weightKg`, `heightCm`, `bmi`, `painScore`). OPD does **not** edit vitals.

---

## 12. Tables

```
consultations
  id, visit_id, queue_ticket_id, appointment_id,
  patient_id, doctor_id, department,
  visit_type, consultation_date, appointment_time,
  status, alert,
  chief_complaint, history_of_present_illness,
  physical_examination, treatment_plan, clinical_notes,
  started_at, completed_at, created_at, updated_at

consultation_diagnoses
  id, consultation_id, icd_code, description

consultation_vitals_snapshots
  consultation_id,
  blood_pressure, heart_rate, temperature, spo2,
  weight_kg, height_cm, bmi, pain_score,
  flag_blood_pressure, ...

icd10_codes
  code, description

prescriptions
  id, consultation_id, visit_id, patient_id,
  prescribed_by, department, prescribed_at,
  status, priority, pharmacist_note

prescription_items
  id, prescription_id, medicine_id, name,
  dosage, duration, quantity, dispensed

lab_orders
  id, order_no, consultation_id, visit_id, patient_id,
  status, priority, ordered_by, ordered_at, collected_at,
  technician_notes, clinical_notes

lab_order_tests
  id, lab_order_id, test_id, test_name
```

Link `consultations.visit_id` → visits, `patient_id` → patients, `doctor_id` → users.

---

## 13. Permissions

| Action | Permission |
|---|---|
| See OPD menu / queue | `opd:view` |
| Save notes, diagnoses, start, complete, prescribe, request lab | `opd:manage` |

Doctor role already includes `opd:view` and `opd:manage`. System Admin bypasses checks.

Use colon form in JWT: `opd:view`, `opd:manage`. Frontend also accepts `opd.view`.

---

## 14. Error envelope (same as login)

```json
{
  "success": false,
  "statusCode": 404,
  "message": "Consultation not found",
  "errors": "Not Found",
  "timestamp": "2026-08-19T07:20:00.000Z",
  "path": "/api/v1/opd/consultations/9999"
}
```

Frontend shows `message` in a toast.

`401` on any OPD call clears the session and returns the user to `/login`.

---

## 15. Frontend mapping (do not rename these keys)

| UI | Frontend reads |
|---|---|
| Queue name | `patientName` |
| Queue ID line | `` `${mrn} • ${age} Y • ${gender[0]}` `` |
| Queue time | `appointmentTime` |
| Queue alert | `alert` |
| Header subtitle | `` `Patient ID: ${mrn} | DOB: ${dateOfBirth} (${age} Y) | ${gender} | ${visitType}` `` |
| BP / HR / Temp / SpO2 / Wt | `vitals.*` |
| Complaints | `chiefComplaint` |
| Exam | `physicalExamination` |
| ICD chips | `diagnoses[].code` + `diagnoses[].description` |
| Plan | `treatmentPlan` |
| Internal notes | `clinicalNotes` |

Do **not** send snake_case (`chief_complaint`, `patient_name`) as the primary JSON.

---

## 16. Seed example for local integration

Use the login seed doctor (`doctor` / `Admin@123`, department `OPD`) as `doctorId`.

Seed creates at least three of today’s consultations (Waiting / In Consult / high-BP alert), **all with the same `doctorId`**:

1. Robert Chen — In Consult, high BP (145/90)
2. Sarah Jenkins — Waiting
3. Miguel Santos — Waiting, High BP Alert (168/102)

QA: while Robert Chen is In Consult, starting Sarah Jenkins must return **409** `Finish the current consultation before starting another`. After End consult, Sarah Jenkins can start.

After `npx prisma migrate deploy`, `npx prisma generate`, and `npx prisma db seed`, the OPD page is not empty after doctor login.
