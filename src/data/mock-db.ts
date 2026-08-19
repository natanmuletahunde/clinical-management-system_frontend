import type {
  Appointment,
  AuditLog,
  Clinic,
  Consultation,
  DashboardSummary,
  InventoryItem,
  Invoice,
  LabOrder,
  NotificationItem,
  Patient,
  Payment,
  Prescription,
  QueueTicket,
  Referral,
  StockTransaction,
  TriageRecord,
  User,
  Visit,
} from "@/types";

export const users: User[] = [
  { id: "u-admin", username: "admin", displayName: "System Administrator", email: "admin@democlinic.local", role: "SYSTEM_ADMIN", title: "System Admin", avatarInitials: "SA", status: "Active", lastLogin: "2026-08-18T08:00:00Z", employeeId: "EMP-001", department: "Administration" },
  { id: "u-reception", username: "reception", displayName: "Receptionist", email: "reception@democlinic.local", role: "RECEPTIONIST", title: "Front Desk", avatarInitials: "RE", status: "Active", lastLogin: "2026-08-18T08:00:00Z", employeeId: "EMP-002", department: "Front Desk" },
  { id: "u-nurse", username: "nurse", displayName: "Triage Nurse", email: "nurse@democlinic.local", role: "TRIAGE_NURSE", title: "Triage Nurse", avatarInitials: "TN", status: "Active", lastLogin: "2026-08-18T08:00:00Z", employeeId: "EMP-003", department: "Triage" },
  { id: "u-doctor", username: "doctor", displayName: "Doctor", email: "doctor@democlinic.local", role: "DOCTOR", title: "Doctor", avatarInitials: "DR", status: "Active", lastLogin: "2026-08-18T08:00:00Z", employeeId: "EMP-004", department: "OPD" },
  { id: "u-cashier", username: "cashier", displayName: "Cashier", email: "cashier@democlinic.local", role: "CASHIER", title: "Cashier", avatarInitials: "CA", status: "Active", lastLogin: "2026-08-18T08:00:00Z", employeeId: "EMP-005", department: "Billing" },
];

export const clinic: Clinic = {
  name: "Demo Clinic",
  registrationNumber: "CLN-001",
  phone: "+251911000000",
  address: "Addis Ababa",
  timezone: "Africa/Addis_Ababa",
  currency: "ETB",
};

export const dashboardSummary: DashboardSummary = {
  todayVisits: 0,
  visitsTrend: 0,
  patientsWaiting: 0,
  appointments: 0,
  appointmentsCompleted: 0,
  revenue: 0,
  revenueTrend: 0,
  labPending: 0,
  labTotal: 0,
  pharmacyDispensed: 0,
  alerts: [],
  patientFlow: [
    { stage: "Reg", value: 10, color: "bg-primary" },
    { stage: "Triage", value: 20, color: "bg-secondary" },
    { stage: "OPD", value: 30, color: "bg-tertiary" },
    { stage: "Lab", value: 15, color: "bg-primary-container" },
    { stage: "Pharm", value: 25, color: "bg-secondary-container" },
  ],
  labLoad: { pending: 0, processing: 0, total: 0 },
  pharmacyLoad: { dispensed: 0, total: 0 },
};

export const recentActivity: { icon: string; tone: string; text: string; meta: string }[] = [];
export const patients: Patient[] = [
  {
    id: 1,
    mrn: "MRN-2026-0001",
    cardNumber: "PCN-2026000001",
    firstName: "Eleanor",
    lastName: "Shellstrop",
    fullName: "Eleanor Shellstrop",
    dateOfBirth: "1992-04-11",
    age: 34,
    gender: "Female",
    phone: "5550123456",
    email: "eleanor.s@example.com",
    address: "18 Harbor Lane",
    bloodGroup: "O+",
    allergies: ["Penicillin"],
    lastVisit: "2026-08-12",
    status: "Active",
    department: "Cardiology",
  },
];
export const appointments: Appointment[] = [];
export const queue: QueueTicket[] = [];
export const visits: Visit[] = [];
export const triageRecords: TriageRecord[] = [];
export const consultations: Consultation[] = [];
export const labOrders: LabOrder[] = [];
export const prescriptions: Prescription[] = [];
export const invoices: Invoice[] = [];
export const payments: Payment[] = [];
export const inventoryItems: InventoryItem[] = [];
export const stockTransactions: StockTransaction[] = [];
export const referrals: Referral[] = [];
export const notifications: NotificationItem[] = [];
export const auditLogs: AuditLog[] = [];
