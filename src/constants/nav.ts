import type { Permission, RoleName } from "@/types";

export const ALL_PERMISSIONS: Permission[] = [
  "dashboard.view",
  "patients.view",
  "patients.create",
  "patients.edit",
  "appointments.view",
  "appointments.manage",
  "queue.view",
  "queue.manage",
  "triage.view",
  "triage.manage",
  "opd.view",
  "opd.manage",
  "lab.view",
  "lab.manage",
  "pharmacy.view",
  "pharmacy.dispense",
  "billing.view",
  "billing.manage",
  "inventory.view",
  "inventory.manage",
  "referrals.view",
  "referrals.manage",
  "notifications.view",
  "reports.view",
  "users.view",
  "users.manage",
  "settings.view",
  "settings.manage",
  "audit.view",
];

export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  SYSTEM_ADMIN: ALL_PERMISSIONS,
  CLINIC_MANAGER: ALL_PERMISSIONS.filter((p) => p !== "users.manage"),
  RECEPTIONIST: [
    "dashboard.view",
    "patients.view",
    "patients.create",
    "patients.edit",
    "appointments.view",
    "appointments.manage",
    "queue.view",
    "queue.manage",
    "notifications.view",
  ],
  CASHIER: ["dashboard.view", "patients.view", "billing.view", "billing.manage", "notifications.view"],
  TRIAGE_NURSE: [
    "dashboard.view",
    "patients.view",
    "queue.view",
    "queue.manage",
    "triage.view",
    "triage.manage",
    "notifications.view",
  ],
  DOCTOR: [
    "dashboard.view",
    "patients.view",
    "appointments.view",
    "queue.view",
    "opd.view",
    "opd.manage",
    "lab.view",
    "pharmacy.view",
    "referrals.view",
    "referrals.manage",
    "notifications.view",
  ],
  LAB_STAFF: ["dashboard.view", "patients.view", "lab.view", "lab.manage", "notifications.view"],
  PHARMACIST: ["dashboard.view", "patients.view", "pharmacy.view", "pharmacy.dispense", "inventory.view", "notifications.view"],
  INVENTORY_OFFICER: ["dashboard.view", "inventory.view", "inventory.manage", "notifications.view"],
  AUDITOR: ["dashboard.view", "reports.view", "audit.view"],
};

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  permission: Permission;
  children?: { href: string; label: string; permission: Permission }[];
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", permission: "dashboard.view" },
  { href: "/patients", label: "Patients", icon: "person", permission: "patients.view" },
  { href: "/appointments", label: "Appointments", icon: "calendar_today", permission: "appointments.view" },
  { href: "/queue", label: "Queue", icon: "groups", permission: "queue.view" },
  { href: "/consultations", label: "OPD", icon: "medical_services", permission: "opd.view" },
  { href: "/laboratory", label: "Lab", icon: "biotech", permission: "lab.view" },
  { href: "/pharmacy", label: "Pharmacy", icon: "medication", permission: "pharmacy.view" },
  { href: "/billing", label: "Billing", icon: "payments", permission: "billing.view" },
  { href: "/inventory", label: "Inventory", icon: "inventory_2", permission: "inventory.view" },
  { href: "/reports", label: "Reports", icon: "assessment", permission: "reports.view" },
  {
    href: "/admin",
    label: "Admin",
    icon: "admin_panel_settings",
    permission: "users.view",
    children: [
      { href: "/users", label: "Users & Roles", permission: "users.view" },
      { href: "/settings", label: "Settings", permission: "settings.view" },
      { href: "/audit", label: "Audit Logs", permission: "audit.view" },
    ],
  },
];

export const DEPARTMENTS = [
  "Cardiology",
  "Orthopedics",
  "General Practice",
  "Neurology",
  "Pediatrics",
  "Laboratory",
  "Pharmacy",
  "Triage",
];

export const ICD10 = [
  { code: "I10", description: "Essential (primary) hypertension" },
  { code: "E11.9", description: "Type 2 diabetes mellitus without complications" },
  { code: "J06.9", description: "Acute upper respiratory infection, unspecified" },
  { code: "M54.5", description: "Low back pain" },
  { code: "K21.0", description: "Gastro-esophageal reflux disease with esophagitis" },
];
