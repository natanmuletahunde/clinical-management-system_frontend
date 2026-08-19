export type RoleName =
  | "SYSTEM_ADMIN"
  | "RECEPTIONIST"
  | "CASHIER"
  | "TRIAGE_NURSE"
  | "DOCTOR"
  | "LAB_STAFF"
  | "PHARMACIST"
  | "INVENTORY_OFFICER"
  | "CLINIC_MANAGER"
  | "AUDITOR";

export type Permission =
  | "dashboard.view"
  | "patients.view"
  | "patients.create"
  | "patients.edit"
  | "appointments.view"
  | "appointments.manage"
  | "queue.view"
  | "queue.manage"
  | "triage.view"
  | "triage.manage"
  | "opd.view"
  | "opd.manage"
  | "lab.view"
  | "lab.manage"
  | "pharmacy.view"
  | "pharmacy.dispense"
  | "billing.view"
  | "billing.manage"
  | "inventory.view"
  | "inventory.manage"
  | "referrals.view"
  | "referrals.manage"
  | "notifications.view"
  | "reports.view"
  | "users.view"
  | "users.manage"
  | "settings.view"
  | "settings.manage"
  | "audit.view";

export interface Role {
  id: string;
  name: RoleName;
  label: string;
  permissions: Permission[];
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: RoleName;
  department?: string;
  title: string;
  avatarInitials: string;
  status: "Active" | "Suspended" | "On Leave";
  lastLogin: string;
  employeeId: string;
}

export interface Session {
  token: string;
  user: User;
  permissions?: string[];
}

export type Gender = "Male" | "Female" | "Other";
export type BloodGroup = "A+" | "A-" | "B+" | "B-" | "O+" | "O-" | "AB+" | "AB-" | "Unknown";

export interface NextOfKin {
  name: string;
  relationship: string;
  phone: string;
  address?: string;
}

export interface Insurance {
  provider?: string;
  policyNumber?: string;
  groupNumber?: string;
  expirationDate?: string;
}

export interface VitalFlags {
  bloodPressure?: boolean;
  heartRate?: boolean;
  temperature?: boolean;
  spo2?: boolean;
  weightKg?: boolean;
}

export interface Vitals {
  bloodPressure?: string;
  heartRate?: number;
  temperature?: number;
  spo2?: number;
  weightKg?: number;
  heightCm?: number;
  bmi?: number;
  painScore?: number;
  flags?: VitalFlags;
}

export interface Patient {
  id: number;
  mrn: string;
  cardNumber: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  age: number;
  gender: Gender;
  nationalId?: string;
  occupation?: string;
  phone: string;
  email?: string;
  address?: string;
  bloodGroup?: BloodGroup;
  allergies: string[];
  chronicConditions?: string;
  nextOfKin?: NextOfKin;
  insurance?: Insurance;
  lastVisit?: string;
  status: "Active" | "Discharged";
  department?: string;
}

export interface PatientCard {
  id: string;
  patientId: string;
  cardNumber: string;
  issuedAt: string;
  status: "Active" | "Replaced";
}

export interface Department {
  id: string;
  name: string;
  code: string;
}

export interface ClinicService {
  id: string;
  name: string;
  departmentId: string;
  price: number;
}

export interface DoctorSchedule {
  id: number;
  doctorId: number;
  doctorName: string;
  department: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

export type AppointmentStatus = "Pending" | "Confirmed" | "Checked-in" | "Completed" | "Cancelled" | "No-show";

export interface Appointment {
  id: number;
  appointmentNo: string;
  patientId: number;
  patientName: string;
  doctorId: number;
  doctorName: string;
  department: string;
  date: string;
  time: string;
  type: "Consultation" | "Follow-up" | "Routine Check";
  status: AppointmentStatus;
  notes?: string;
}

export type QueueStatus = "Waiting" | "Called" | "In Progress" | "In-Triage" | "Sample Collection" | "Completed";
export type QueuePriority = "Emergency" | "Urgent" | "Standard";

export interface QueueSummary {
  totalWaiting: number;
  averageWaitMinutes: number;
  longestWaitMinutes: number;
  longestWaitToken: string;
  waitingChangePercent: number;
  averageWaitDeltaMinutes: number;
}

export interface QueueTicket {
  id: string;
  token: string;
  patientId: string;
  patientName: string;
  department: string;
  service: string;
  status: QueueStatus;
  waitMinutes: number;
  priority: QueuePriority;
  createdAt: string;
  /**
   * Optional linkage for scheduled follow-up workflows.
   * Used to route the patient back into triage/OPD on a repeating schedule.
   */
  careCourseId?: string;
  followUpVisitId?: string;
  scheduledAt?: string;
  doctorId?: string;
}

export type TriagePriority = "Emergency" | "Urgent" | "Standard" | "Non-urgent";

export interface TriageRecord {
  id: string;
  visitId: string;
  patientId: string;
  patientName: string;
  reasonForVisit: string;
  vitals: Vitals;
  allergies: string[];
  pregnancyStatus?: "Yes" | "No" | "N/A";
  priority: TriagePriority;
  nurseRemarks?: string;
  completedAt?: string;
}

export type CareCourseStatus = "Active" | "Completed";

export interface CareCourse {
  id: string;
  patientId: string;
  patientName: string;
  medicationName: string;
  /**
   * Total duration of the repeating schedule (example: 40 days).
   */
  durationDays: number;
  /**
   * Interval between follow-ups in days (example: daily => 1).
   */
  intervalDays: number;
  startedAt: string; // ISO
  endedAt?: string; // ISO
  status: CareCourseStatus;
}

export type FollowUpStatus = "Scheduled" | "Completed";

export interface FollowUpVisit {
  id: string;
  careCourseId: string;
  patientId: string;
  scheduledAt: string; // ISO
  status: FollowUpStatus;
  triageRecordId?: string;
  prescriptionId?: string;
}

export interface Visit {
  id: string;
  patientId: string;
  patientName: string;
  type: "Appointment" | "Walk-in";
  department: string;
  status: "Registered" | "Triaged" | "In Consultation" | "Completed";
  arrivedAt: string;
}

export interface Diagnosis {
  code: string;
  description: string;
}

export type ConsultationStatus = "Waiting" | "In Consult" | "Completed";
export type VisitType = "Consultation" | "Follow-up" | "Routine Check" | "General Checkup";

export interface Consultation {
  id: string;
  visitId: string;
  queueTicketId?: string | null;
  appointmentId?: string | null;
  patientId: string;
  patientName: string;
  mrn: string;
  cardNumber?: string;
  age: number;
  gender: Gender;
  dateOfBirth: string;
  visitType?: VisitType | string;
  department?: string;
  doctorId?: string;
  doctorName?: string;
  consultationDate?: string;
  appointmentTime: string;
  status: ConsultationStatus;
  alert?: string | null;
  allergies?: string[];
  chiefComplaint?: string;
  historyOfPresentIllness?: string;
  physicalExamination?: string;
  diagnoses: Diagnosis[];
  treatmentPlan?: string;
  clinicalNotes?: string;
  vitals: Vitals;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type LabOrderStatus = "Pending" | "Authorized" | "Collected" | "Processing" | "Verified" | "Released";
export type LabPriority = "STAT" | "Urgent" | "Routine";

export interface LabAnalyte {
  analyte: string;
  unit: string;
  reference: string;
  sortOrder?: number;
}

export interface LaboratoryTest {
  id: string;
  code: string;
  name: string;
  category: string;
  price: number;
  shortLabel?: string;
  isActive?: boolean;
  analytes?: LabAnalyte[];
}

export interface LabResult {
  analyte: string;
  value: string;
  unit: string;
  reference: string;
  flag?: "Normal" | "Low" | "High" | "Critical";
}

export interface LabOrder {
  id: string;
  orderNo: string;
  consultationId?: string;
  visitId?: string;
  patientId: string;
  patientName: string;
  patientMeta: string;
  tests: string[];
  status: LabOrderStatus;
  priority: LabPriority;
  orderedBy: string;
  /**
   * Optional timestamps for report aggregation.
   * UI pages currently display time-only fields (e.g. collectedAt = "09:42 AM"),
   * so these date fields are additive and safe.
   */
  orderedAt?: string;
  collectedAtDate?: string | null;
  collectedAt?: string | null;
  results?: LabResult[];
  technicianNotes?: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface Medicine {
  id: string;
  code: string;
  name: string;
  strength: string;
  form: string;
  stock?: number;
}

export interface MedicineBatch {
  id: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
}

export interface PrescriptionItem {
  medicineId: string;
  name: string;
  dosage: string;
  duration: string;
  quantity: number;
  stock: number;
  dispensed: boolean;
}

export type PrescriptionStatus = "Pending" | "Authorized" | "Dispensing" | "Dispensed";

export interface Prescription {
  id: string;
  consultationId?: string;
  visitId?: string;
  patientId: string;
  patientName: string;
  mrn: string;
  age: number;
  gender: Gender;
  allergies: string[];
  prescribedBy: string;
  department: string;
  prescribedAt: string;
  status: PrescriptionStatus;
  priority: "High Priority" | "Standard";
  items: PrescriptionItem[];
  pharmacistNote?: string | null;
}

export type InvoiceStatus = "Paid" | "Partial" | "Pending" | "Overdue";

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  patientId: string;
  patientName: string;
  date: string;
  amount: number;
  paidAmount: number;
  balance: number;
  status: InvoiceStatus;
  department: string;
  items: InvoiceItem[];
}

export interface Payment {
  id: string;
  invoiceId: string;
  patientName: string;
  amount: number;
  method: "Cash" | "Card" | "Insurance" | "Mobile Money";
  receivedAt: string;
  cashier: string;
  receiptNo: string;
}

export interface Refund {
  id: string;
  invoiceId: string;
  patientName: string;
  amount: number;
  reason: string;
  processedAt: string;
}

export type StockStatus = "In Stock" | "Low Stock" | "Expiring Soon" | "Out of Stock";

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: "Medicine" | "Consumables" | "Equipment";
  currentStock: number;
  unit: string;
  reorderPoint: number;
  status: StockStatus;
  expiryNote?: string;
}

export interface InventoryBatch {
  id: string;
  itemId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
}

export interface StockTransaction {
  id: string;
  itemId: string;
  itemName: string;
  type: "IN" | "OUT" | "TRANSFER" | "ADJUSTMENT";
  quantity: number;
  batchNumber?: string;
  performedBy: string;
  at: string;
  notes?: string;
}

export interface Referral {
  id: string;
  patientId: string;
  patientName: string;
  fromDoctor: string;
  toDepartment: string;
  reason: string;
  status: "Pending" | "Accepted" | "Completed";
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: "alert" | "info" | "success";
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  eventType: string;
  resource: string;
  ipAddress: string;
  severity: "info" | "warning" | "critical";
}

export interface Clinic {
  name: string;
  registrationNumber: string;
  phone: string;
  address: string;
  timezone: string;
  currency: string;
}

export interface SystemSetting {
  compactTableRows: boolean;
  autoLockMinutes: number;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface DashboardSummary {
  todayVisits: number;
  visitsTrend: number;
  patientsWaiting: number;
  appointments: number;
  appointmentsCompleted: number;
  revenue: number;
  revenueTrend: number;
  labPending: number;
  labTotal: number;
  pharmacyDispensed: number;
  alerts: { label: string; tone: "critical" | "neutral" }[];
  patientFlow: { stage: string; value: number; color: string }[];
  labLoad: { pending: number; processing: number; total: number };
  pharmacyLoad: { dispensed: number; total: number };
}
