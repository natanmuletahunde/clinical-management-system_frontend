import { ApiError, fetchApi } from "@/lib/api-client";
import { ICD10 } from "@/constants/nav";
import type {
  Consultation,
  Diagnosis,
  LabOrder,
  LaboratoryTest,
  Medicine,
  Paginated,
  Prescription,
} from "@/types";

export type ConsultationPatch = Pick<
  Consultation,
  "chiefComplaint" | "historyOfPresentIllness" | "physicalExamination" | "diagnoses" | "treatmentPlan" | "clinicalNotes"
>;

export type CompleteConsultationResult = {
  id: string;
  status: Consultation["status"];
  completedAt: string | null;
};

export type CreatePrescriptionInput = {
  priority: Prescription["priority"];
  items: Array<{
    medicineId: string;
    name: string;
    dosage: string;
    duration: string;
    quantity: number;
    instructions?: string;
  }>;
};

export type CreateLabOrderInput = {
  priority: LabOrder["priority"];
  clinicalNotes?: string;
  tests: Array<{ id: string; code: string; name: string }>;
};

export type PatientHistoryEntry = {
  id: string;
  date: string;
  department?: string;
  visitType?: string;
  chiefComplaint?: string;
  diagnoses?: Diagnosis[];
  status?: string;
  detail?: string;
};

export type PatientHistory = {
  patientId: string;
  allergies: string[];
  chronicConditions: string;
  entries: PatientHistoryEntry[];
};

const PATCH_KEYS: (keyof ConsultationPatch)[] = [
  "chiefComplaint",
  "historyOfPresentIllness",
  "physicalExamination",
  "diagnoses",
  "treatmentPlan",
  "clinicalNotes",
];

function todayDate() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

function asList<T>(result: T[] | Paginated<T> | null | undefined): T[] {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.data)) return result.data;
  return [];
}

function asConsultation(raw: Consultation): Consultation {
  return {
    ...raw,
    id: String(raw.id ?? ""),
    visitId: String(raw.visitId ?? ""),
    patientId: String(raw.patientId ?? ""),
    doctorId: raw.doctorId != null ? String(raw.doctorId) : raw.doctorId,
    diagnoses: Array.isArray(raw.diagnoses) ? raw.diagnoses : [],
    allergies: Array.isArray(raw.allergies) ? raw.allergies : [],
    vitals: raw.vitals ?? {},
  };
}

function pickPatch(patch: Partial<ConsultationPatch>) {
  const body: Record<string, unknown> = {};
  for (const key of PATCH_KEYS) {
    if (key in patch) body[key] = patch[key];
  }
  return body;
}

function localIcdMatches(q: string): Diagnosis[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  return ICD10.filter((d) => `${d.code} ${d.description}`.toLowerCase().includes(needle));
}

function historyEntriesFromUnknown(raw: unknown): PatientHistoryEntry[] {
  const rows = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? Array.isArray((raw as { visits?: unknown }).visits)
        ? (raw as { visits: unknown[] }).visits
        : Array.isArray((raw as { consultations?: unknown }).consultations)
          ? (raw as { consultations: unknown[] }).consultations
          : Array.isArray((raw as { history?: unknown }).history)
            ? (raw as { history: unknown[] }).history
            : Array.isArray((raw as { data?: unknown }).data)
              ? (raw as { data: unknown[] }).data
              : []
      : [];

  return rows.map((item, index) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const diagnoses = Array.isArray(row.diagnoses) ? (row.diagnoses as Diagnosis[]) : [];
    const date = String(row.date ?? row.consultationDate ?? row.orderedAt ?? row.createdAt ?? "");
    const chiefComplaint = String(row.chiefComplaint ?? row.reasonForVisit ?? row.detail ?? "");
    return {
      id: String(row.id ?? index),
      date,
      department: row.department ? String(row.department) : undefined,
      visitType: row.visitType ? String(row.visitType) : undefined,
      chiefComplaint: chiefComplaint || undefined,
      diagnoses,
      status: row.status ? String(row.status) : undefined,
      detail: diagnoses.map((d) => `${d.code} ${d.description}`.trim()).filter(Boolean).join(", ") || undefined,
    };
  });
}

function asPatientHistory(raw: unknown, patientId: string): PatientHistory {
  const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return {
    patientId: String(obj.patientId ?? patientId),
    allergies: Array.isArray(obj.allergies) ? obj.allergies.map(String) : [],
    chronicConditions: String(obj.chronicConditions ?? ""),
    entries: historyEntriesFromUnknown(raw),
  };
}

export const OPD_BUSY_MESSAGE = "Finish the current consultation before starting another";

export function opdApiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export const consultationService = {
  async list(params: { status?: string; date?: string } = {}) {
    const query = new URLSearchParams();
    query.set("status", params.status ?? "Waiting,In Consult");
    query.set("date", params.date ?? todayDate());
    const result = await fetchApi<Consultation[] | Paginated<Consultation>>(`/opd/consultations?${query.toString()}`);
    return asList(result)
      .map(asConsultation)
      .filter((row) => row.status !== "Completed");
  },

  async get(id: string) {
    return asConsultation(await fetchApi<Consultation>(`/opd/consultations/${id}`));
  },

  async save(id: string, patch: Partial<ConsultationPatch>) {
    return asConsultation(
      await fetchApi<Consultation>(`/opd/consultations/${id}`, {
        method: "PATCH",
        body: JSON.stringify(pickPatch(patch)),
      }),
    );
  },

  async start(id: string) {
    return asConsultation(
      await fetchApi<Consultation>(`/opd/consultations/${id}/start`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
    );
  },

  async complete(id: string) {
    return fetchApi<CompleteConsultationResult>(`/opd/consultations/${id}/complete`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  },

  async searchIcd10(q: string) {
    const query = q.trim();
    if (!query) return [];
    try {
      const result = await fetchApi<Diagnosis[] | Paginated<Diagnosis>>(`/icd10?q=${encodeURIComponent(query)}`);
      const rows = asList(result);
      return rows.length ? rows : localIcdMatches(query);
    } catch {
      return localIcdMatches(query);
    }
  },

  async searchMedicines(q: string) {
    const query = q.trim();
    if (!query) return [];
    const result = await fetchApi<Medicine[] | Paginated<Medicine>>(
      `/pharmacy/medicines?q=${encodeURIComponent(query)}`,
    );
    return asList(result).map((row) => ({ ...row, id: String(row.id ?? "") }));
  },

  async listPrescriptions(consultationId: string) {
    const result = await fetchApi<Prescription[] | Paginated<Prescription>>(
      `/opd/consultations/${consultationId}/prescriptions`,
    );
    return asList(result).map((row) => ({ ...row, id: String(row.id ?? "") }));
  },

  async createPrescription(consultationId: string, input: CreatePrescriptionInput) {
    return fetchApi<Prescription>(`/opd/consultations/${consultationId}/prescriptions`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async searchLabTests(q: string) {
    const query = q.trim();
    if (!query) return [];
    const result = await fetchApi<LaboratoryTest[] | Paginated<LaboratoryTest>>(
      `/laboratory/tests?q=${encodeURIComponent(query)}`,
    );
    return asList(result).map((row) => ({ ...row, id: String(row.id ?? "") }));
  },

  async listLabOrders(consultationId: string) {
    const result = await fetchApi<LabOrder[] | Paginated<LabOrder>>(
      `/opd/consultations/${consultationId}/lab-orders`,
    );
    return asList(result).map((row) => ({
      ...row,
      id: String(row.id ?? ""),
      tests: Array.isArray(row.tests) ? row.tests : [],
    }));
  },

  async createLabOrder(consultationId: string, input: CreateLabOrderInput) {
    return fetchApi<LabOrder>(`/opd/consultations/${consultationId}/lab-orders`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async patientHistory(patientId: string) {
    const raw = await fetchApi<unknown>(`/patients/${patientId}/history`);
    return asPatientHistory(raw, patientId);
  },
};
