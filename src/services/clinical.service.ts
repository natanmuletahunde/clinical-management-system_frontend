import { mockRequest } from "@/lib/api-client";
import { prescriptions, triageRecords } from "@/data/mock-db";
import type { Consultation, Prescription, TriageRecord } from "@/types";

export { laboratoryService } from "@/services/laboratory.service";
export { consultationService } from "@/services/consultation.service";

let rxStore = [...prescriptions];
let triageStore = [...triageRecords];

export const triageService = {
  async list() {
    return mockRequest(triageStore);
  },
  async create(input: Omit<TriageRecord, "id" | "completedAt">) {
    const record: TriageRecord = { ...input, id: `t-${Date.now()}`, completedAt: new Date().toISOString() };
    triageStore = [record, ...triageStore];
    return mockRequest(record, 500);
  },
};

export const pharmacyService = {
  async list() {
    return mockRequest(rxStore);
  },
  async dispense(id: string, itemIndex?: number) {
    rxStore = rxStore.map((rx) => {
      if (rx.id !== id) return rx;
      const items = rx.items.map((item, idx) => (itemIndex === undefined || idx === itemIndex ? { ...item, dispensed: true } : item));
      const done = items.every((i) => i.dispensed);
      return { ...rx, items, status: done ? "Dispensed" : "Dispensing" };
    });
    return mockRequest(rxStore.find((r) => r.id === id)!);
  },
  async createPrescription(input: {
    patientId: string;
    patientName: string;
    mrn: string;
    allergies: string[];
    department: string;
    prescribedBy: string;
    medicationName: string;
    age: number;
    gender: Consultation["gender"];
  }) {
    const rx: Prescription = {
      id: `rx-${Date.now()}`,
      patientId: input.patientId,
      patientName: input.patientName,
      mrn: input.mrn,
      age: input.age,
      gender: input.gender,
      allergies: input.allergies,
      prescribedBy: input.prescribedBy,
      department: input.department,
      prescribedAt: new Date().toISOString(),
      status: "Pending",
      priority: "Standard",
      items: [
        {
          medicineId: "m-scheduled",
          name: input.medicationName,
          dosage: "1 Tab, PO, Daily",
          duration: "1 day",
          quantity: 1,
          stock: 100,
          dispensed: false,
        },
      ],
    };

    rxStore = [rx, ...rxStore];
    return mockRequest(rx);
  },
};

export const billingService = {
  async invoices() {
    const { invoices, payments } = await import("@/data/mock-db");
    return mockRequest({ invoices, payments });
  },
};

export const inventoryService = {
  async list() {
    const { inventoryItems, stockTransactions } = await import("@/data/mock-db");
    return mockRequest({ items: inventoryItems, transactions: stockTransactions });
  },
};

export const referralService = {
  async list() {
    const { referrals } = await import("@/data/mock-db");
    return mockRequest(referrals);
  },
};

export const notificationService = {
  async list() {
    const { notifications } = await import("@/data/mock-db");
    return mockRequest(notifications);
  },
};

export const auditService = {
  async list() {
    const { auditLogs } = await import("@/data/mock-db");
    return mockRequest(auditLogs);
  },
};
