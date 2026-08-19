import { mockList, mockRequest, fetchApi } from "@/lib/api-client";
import { initials } from "@/lib/utils";
import { dashboardSummary, recentActivity, users } from "@/data/mock-db";
import type { RoleName, Session, User } from "@/types";

type BackendLoginResponse = {
  accessToken?: string;
  token?: string;
  user?: Record<string, unknown>;
};

const ROLE_ALIASES: Record<string, RoleName> = {
  system_administrator: "SYSTEM_ADMIN",
  system_admin: "SYSTEM_ADMIN",
  receptionist: "RECEPTIONIST",
  cashier: "CASHIER",
  triage_nurse: "TRIAGE_NURSE",
  doctor: "DOCTOR",
  laboratory_staff: "LAB_STAFF",
  lab_staff: "LAB_STAFF",
  pharmacist: "PHARMACIST",
  inventory_officer: "INVENTORY_OFFICER",
  clinic_manager: "CLINIC_MANAGER",
  auditor: "AUDITOR",
};

function mapRole(roleName: unknown): RoleName {
  const key = String(roleName ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return ROLE_ALIASES[key] ?? "RECEPTIONIST";
}

function mapUser(raw: Record<string, unknown> | undefined): User {
  const firstName = String(raw?.firstName ?? "");
  const lastName = String(raw?.lastName ?? "");
  const username = String(raw?.username ?? "");
  const displayName = [firstName, lastName].filter(Boolean).join(" ") || username || "Staff";
  const department = raw?.department;
  const departmentName =
    department && typeof department === "object" && "departmentName" in department
      ? String((department as { departmentName?: string }).departmentName ?? "")
      : String(raw?.departmentName ?? raw?.department ?? "");

  const title = String(raw?.title ?? "").trim() || String(raw?.roleName ?? "").trim() || "Staff";

  return {
    id: String(raw?.id ?? ""),
    username,
    displayName,
    email: String(raw?.email ?? ""),
    role: mapRole(raw?.roleName ?? raw?.role),
    department: departmentName || undefined,
    title,
    avatarInitials: initials(displayName),
    status: raw?.status === "Active" ? "Active" : raw?.status === "On Leave" ? "On Leave" : "Suspended",
    lastLogin: String(raw?.lastLoginAt ?? raw?.lastLogin ?? new Date().toISOString()),
    employeeId: String(raw?.employeeId ?? raw?.id ?? ""),
  };
}

function permissionsFrom(raw: Record<string, unknown> | undefined): string[] {
  return Array.isArray(raw?.permissions) ? (raw.permissions as string[]) : [];
}

function sessionFromPayload(json: BackendLoginResponse, fallbackToken = ""): Session {
  const rawUser = (json.user ?? (json as unknown as Record<string, unknown>)) as Record<string, unknown> | undefined;
  const user = mapUser(rawUser);
  const permissions = permissionsFrom(rawUser);
  const token = json.accessToken || json.token || fallbackToken;
  return { token, user, permissions };
}

export const authService = {
  async login(username: string, password: string): Promise<Session> {
    const json = await fetchApi<BackendLoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });

    const session = sessionFromPayload(json);
    if (!session.token) {
      throw new Error("Login succeeded but no access token was returned.");
    }
    return session;
  },

  async me(fallbackToken = ""): Promise<Session> {
    const json = await fetchApi<BackendLoginResponse>("/auth/me");
    const session = sessionFromPayload(json, fallbackToken);
    if (!session.token) {
      throw new Error("Session is missing an access token.");
    }
    return session;
  },
};

export const dashboardService = {
  async getSummary() {
    return mockRequest(dashboardSummary);
  },
  async getActivity() {
    return mockRequest(recentActivity);
  },
};

export const userService = {
  async list(page = 1, pageSize = 10, query = "", roleGroup = "all") {
    let items = users;
    if (query) {
      const q = query.toLowerCase();
      items = items.filter((u) => u.displayName.toLowerCase().includes(q) || u.employeeId.toLowerCase().includes(q));
    }
    if (roleGroup === "clinical") {
      items = items.filter((u) => ["DOCTOR", "TRIAGE_NURSE", "LAB_STAFF", "PHARMACIST"].includes(u.role));
    }
    if (roleGroup === "administrative") {
      items = items.filter((u) => ["SYSTEM_ADMIN", "RECEPTIONIST", "CASHIER", "AUDITOR", "CLINIC_MANAGER", "INVENTORY_OFFICER"].includes(u.role));
    }
    return mockList(items, page, pageSize);
  },
  async get(id: string) {
    const user = users.find((u) => u.id === id);
    if (!user) throw new Error("User not found");
    return mockRequest(user);
  },
};
