# Login Module — Frontend Integration Contract

Confirmed backend contract for Staff Login. The frontend keeps the current request payload shape and now matches this response.

**Base URL:** `/api/v1`  
**Login:** `POST /api/v1/auth/login` (no `Authorization` header)  
**Later calls:** `Authorization: Bearer <accessToken>`  
**IDs:** returned as strings on the login user object (e.g. `"1"`)

---

## Section 10 checklist (confirmed)

| Item | Backend confirmation |
|---|---|
| Login URL | `POST http://localhost:3000/api/v1/auth/login` |
| Envelope | `{ success, data, timestamp }` — frontend reads `response.data` |
| Token field | `accessToken` |
| JWT expiry | 8 hours (`JWT_EXPIRES_IN=8h`). No refresh-token flow. |
| `roleName` strings | snake_case aliases in the table below |
| Permissions format | colon style `module:action` (e.g. `patients:view`, `users:manage`) |
| Suspended users | cannot log in — `403 { "message": "Account is suspended" }` |
| On Leave users | can log in; status is returned as `"On Leave"` |
| Seed credentials | `admin` / `Admin@123` |
| CORS | `http://localhost:3001` and `http://localhost:3000` (`CORS_ORIGINS`) |

Frontend env: `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1`

---

## 1. Login — `POST /api/v1/auth/login`

**Headers:** `Content-Type: application/json` (no Bearer token)

```json
{
  "username": "admin",
  "password": "Admin@123"
}
```

`username` is the Clinical ID / staff username, not email.

### Success 200 OK

Frontend unwraps `data` when present.

```json
{
  "success": true,
  "data": {
    "accessToken": "<jwt>",
    "user": {
      "id": "1",
      "username": "admin",
      "firstName": "System",
      "lastName": "Administrator",
      "email": "admin@democlinic.local",
      "roleName": "system_administrator",
      "title": "System Admin",
      "status": "Active",
      "lastLoginAt": "2026-08-18T22:55:46.328Z",
      "employeeId": "EMP-001",
      "department": {
        "id": 7,
        "departmentName": "Administration"
      },
      "permissions": ["dashboard:view", "patients:view", "users:manage"]
    }
  },
  "timestamp": "2026-08-18T22:55:46.787Z"
}
```

`last_login_at` is updated on every successful login.

### Failure

| Case | HTTP | message |
|---|---|---|
| Invalid username or password | 401 | `Invalid username or password` |
| Suspended account | 403 | `Account is suspended` |

```json
{
  "success": false,
  "statusCode": 401,
  "message": "Invalid username or password",
  "errors": "Unauthorized",
  "timestamp": "2026-08-18T22:56:21.967Z",
  "path": "/api/v1/auth/login"
}
```

The login page shows `message` in a toast.

---

## 2. Login user object — fields the frontend maps

| Frontend field | Backend key | Notes |
|---|---|---|
| `id` | `user.id` | string |
| `username` | `user.username` | Clinical ID / staff username |
| `displayName` | computed from `firstName` + `lastName` | |
| `email` | `user.email` | |
| `role` | `user.roleName` | see aliases below |
| `department` | `user.department.departmentName` | nested `{ id, departmentName }` |
| `title` | `user.title` | navbar title (not `roleName`) |
| `status` | `user.status` | `Active` \| `Suspended` \| `On Leave` |
| `lastLogin` | `user.lastLoginAt` | ISO datetime |
| `employeeId` | `user.employeeId` | e.g. `EMP-001` |
| `permissions` | `user.permissions` | string array |

Password hash is never returned.

---

## 3. Roles

| Frontend `RoleName` | Backend `roleName` | Label |
|---|---|---|
| `SYSTEM_ADMIN` | `system_administrator` | System Admin |
| `RECEPTIONIST` | `receptionist` | Receptionist |
| `CASHIER` | `cashier` | Cashier |
| `TRIAGE_NURSE` | `triage_nurse` | Triage Nurse |
| `DOCTOR` | `doctor` | Doctor |
| `LAB_STAFF` | `laboratory_staff` | Laboratory Staff |
| `PHARMACIST` | `pharmacist` | Pharmacist |
| `INVENTORY_OFFICER` | `inventory_officer` | Inventory Officer |
| `CLINIC_MANAGER` | `clinic_manager` | Clinic Manager |
| `AUDITOR` | `auditor` | Auditor |

`SYSTEM_ADMIN` bypasses permission checks. Frontend `can()` also treats it as full access.

---

## 4. Permissions

Format: `module:action` (colon). Frontend also accepts `module.action` and remaps `view↔read`, `edit↔update`.

If `user.permissions` is a non-empty array, menus are **server-driven** from that list. Role fallback is used only when the array is missing or empty.

Seeded login keys:

- `dashboard:view`
- `patients:view`, `patients:create`, `patients:edit`
- `appointments:view`, `appointments:manage`
- `queue:view`, `queue:manage`
- `triage:view`, `triage:manage`
- `opd:view`, `opd:manage`
- `lab:view`, `lab:manage`
- `pharmacy:view`, `pharmacy:dispense`
- `billing:view`, `billing:manage`
- `inventory:view`, `inventory:manage`
- `referrals:view`, `referrals:manage`
- `notifications:view`
- `reports:view`
- `users:view`, `users:manage`
- `settings:view`, `settings:manage`
- `audit:view`

---

## 5. Session behavior

1. Frontend calls `POST /api/v1/auth/login` with `{ username, password }` (no Bearer header).
2. Backend returns `{ accessToken, user }` inside `data`.
3. Frontend stores `{ token, user, permissions }` in `localStorage` key `cms.session`.
4. Later API calls send `Authorization: Bearer {token}`.
5. On reload, frontend calls `GET /api/v1/auth/me`. `401`/`403` clear the session. Other errors keep the cached session.
6. Later `401` responses (except login) clear `cms.session` and return the user to `/login`.
7. Logout is client-only (clears `cms.session`). `POST /auth/logout` is not required.
8. No refresh token. Access token lasts 8 hours.

---

## 6. Seed credentials

| Field | Value |
|---|---|
| Username | `admin` |
| Password | `Admin@123` |
| Role | `system_administrator` |
| Status | `Active` |
| Employee ID | `EMP-001` |
| Email | `admin@democlinic.local` |
| Title | `System Admin` |
| Department | `Administration` |

Optional demo staff (password `Admin@123`): `reception`, `nurse`, `doctor`, `cashier`.

---

## 7. Not used by the login page

- Forgot password / reset
- Refresh token endpoint
- Logout endpoint
- 2FA
- Register / signup
