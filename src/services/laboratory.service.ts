import { ApiError, fetchApi } from "@/lib/api-client";
import type { LabOrder, LabResult, LaboratoryTest, Paginated } from "@/types";

export type LabStats = {
  pendingOrders: number;
  pendingTrendPercent: number;
  pendingTrendUp: boolean;
  samplesCollected: number;
  processing: number;
  resultsReady: number;
};

export type LabOrderListParams = {
  q?: string;
  status?: string;
  priority?: string;
  testCode?: string;
  patientId?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
};

export type CreateLabOrderInput = {
  patientId: string;
  consultationId?: string;
  priority: LabOrder["priority"];
  testIds: string[];
  orderedByUserId?: string;
};

type LabResultsBody = {
  results?: LabResult[];
  technicianNotes?: string;
};

function asOrder(raw: LabOrder): LabOrder {
  return {
    ...raw,
    id: String(raw.id ?? ""),
    patientId: String(raw.patientId ?? ""),
    tests: Array.isArray(raw.tests) ? raw.tests : [],
    results: Array.isArray(raw.results) ? raw.results : [],
  };
}

function unwrapOrders(result: Paginated<LabOrder> | LabOrder[]): LabOrder[] {
  const rows = Array.isArray(result) ? result : result.data ?? [];
  return rows.map(asOrder);
}

function resultsBody(results?: LabResult[], technicianNotes?: string): LabResultsBody {
  return {
    results: results ?? [],
    technicianNotes: technicianNotes ?? "",
  };
}

export const laboratoryService = {
  async stats() {
    return fetchApi<LabStats>("/lab/stats");
  },

  async list(params: LabOrderListParams = {}) {
    const query = new URLSearchParams();
    if (params.q) query.set("q", params.q);
    if (params.status) query.set("status", params.status);
    if (params.priority) query.set("priority", params.priority);
    if (params.testCode) query.set("testCode", params.testCode);
    if (params.patientId) query.set("patientId", params.patientId);
    if (params.sort) query.set("sort", params.sort);
    if (params.page) query.set("page", String(params.page));
    if (params.pageSize) query.set("pageSize", String(params.pageSize));
    const qs = query.toString();
    const result = await fetchApi<Paginated<LabOrder> | LabOrder[]>(qs ? `/lab/orders?${qs}` : "/lab/orders");
    return unwrapOrders(result);
  },

  async get(id: string) {
    return asOrder(await fetchApi<LabOrder>(`/lab/orders/${id}`));
  },

  async tests() {
    const result = await fetchApi<Paginated<LaboratoryTest> | LaboratoryTest[]>("/lab/tests");
    return Array.isArray(result) ? result : result.data ?? [];
  },

  async saveDraft(id: string, results?: LabResult[], technicianNotes?: string) {
    return asOrder(
      await fetchApi<LabOrder>(`/lab/orders/${id}/draft`, {
        method: "PATCH",
        body: JSON.stringify(resultsBody(results, technicianNotes)),
      }),
    );
  },

  async verify(id: string, results?: LabResult[], technicianNotes?: string) {
    return asOrder(
      await fetchApi<LabOrder>(`/lab/orders/${id}/verify`, {
        method: "POST",
        body: JSON.stringify(resultsBody(results, technicianNotes)),
      }),
    );
  },

  async collect(id: string, collectedAt?: string) {
    return asOrder(
      await fetchApi<LabOrder>(`/lab/orders/${id}/collect`, {
        method: "POST",
        body: JSON.stringify({ collectedAt: collectedAt ?? new Date().toISOString() }),
      }),
    );
  },

  async create(input: CreateLabOrderInput) {
    return asOrder(
      await fetchApi<LabOrder>("/lab/orders", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    );
  },

  /** Alias used by the Lab page Verify & Release button. */
  async saveResults(id: string, results?: LabResult[], technicianNotes?: string) {
    return this.verify(id, results, technicianNotes);
  },
};

export function labApiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
