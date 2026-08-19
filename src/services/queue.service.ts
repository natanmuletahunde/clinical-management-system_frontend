import { ApiError, fetchApi } from "@/lib/api-client";
import type { QueuePriority, QueueSummary, QueueTicket } from "@/types";

export type { QueueSummary };

export type QueueListParams = {
  department?: string;
  status?: string;
  query?: string;
  page?: number;
  pageSize?: number;
};

export type QueueListResult = {
  tickets: QueueTicket[];
  summary: QueueSummary;
  total?: number;
  page?: number;
  pageSize?: number;
  pageCount?: number;
};

export type CreateQueueTicketInput = {
  patientId: string;
  department: string;
  service: string;
  priority?: QueuePriority;
  careCourseId?: string;
  followUpVisitId?: string;
  scheduledAt?: string;
  /** When set, OPD consultation is created for this doctor. If omitted, backend assigns one in the department. */
  doctorId?: string;
};

const emptySummary: QueueSummary = {
  totalWaiting: 0,
  averageWaitMinutes: 0,
  longestWaitMinutes: 0,
  longestWaitToken: "",
  waitingChangePercent: 0,
  averageWaitDeltaMinutes: 0,
};

function compact(value: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== ""),
  );
}

function asTicket(raw: QueueTicket): QueueTicket {
  return {
    ...raw,
    id: String(raw.id ?? ""),
    token: String(raw.token ?? ""),
    patientId: String(raw.patientId ?? ""),
    patientName: String(raw.patientName ?? ""),
    department: String(raw.department ?? ""),
    service: String(raw.service ?? ""),
    waitMinutes: Number(raw.waitMinutes ?? 0),
    careCourseId: raw.careCourseId != null && raw.careCourseId !== "" ? String(raw.careCourseId) : undefined,
    followUpVisitId: raw.followUpVisitId != null && raw.followUpVisitId !== "" ? String(raw.followUpVisitId) : undefined,
    scheduledAt: raw.scheduledAt || undefined,
  };
}

function createdTickets(raw: unknown): QueueTicket[] {
  if (Array.isArray(raw)) return raw.map((item) => asTicket(item as QueueTicket));
  if (raw && typeof raw === "object" && Array.isArray((raw as QueueListResult).tickets)) {
    return (raw as QueueListResult).tickets.map(asTicket);
  }
  if (raw && typeof raw === "object") return [asTicket(raw as QueueTicket)];
  return [];
}

function toCreatePayload(input: CreateQueueTicketInput | QueueTicket) {
  return compact({
    patientId: String(input.patientId),
    department: input.department,
    service: input.service,
    priority: input.priority,
    careCourseId: input.careCourseId,
    followUpVisitId: input.followUpVisitId,
    scheduledAt: input.scheduledAt,
    doctorId: "doctorId" in input && input.doctorId != null ? String(input.doctorId) : undefined,
  });
}

function normalizeList(raw: QueueListResult | QueueTicket[]): QueueListResult {
  if (Array.isArray(raw)) {
    const tickets = raw.map(asTicket);
    return { tickets, summary: { ...emptySummary, totalWaiting: tickets.filter((t) => t.status !== "Completed").length } };
  }

  const tickets = Array.isArray(raw.tickets) ? raw.tickets.map(asTicket) : [];
  return {
    tickets,
    summary: { ...emptySummary, ...raw.summary },
    total: raw.total,
    page: raw.page,
    pageSize: raw.pageSize,
    pageCount: raw.pageCount,
  };
}

export const queueService = {
  async list(params: QueueListParams = {}) {
    const query = new URLSearchParams();
    if (params.department) query.set("department", params.department);
    if (params.status) query.set("status", params.status);
    if (params.query) query.set("query", params.query);
    if (params.page) query.set("page", String(params.page));
    if (params.pageSize) query.set("pageSize", String(params.pageSize));
    const qs = query.toString();
    const result = await fetchApi<QueueListResult | QueueTicket[]>(qs ? `/queue?${qs}` : "/queue");
    return normalizeList(result);
  },

  async create(input: CreateQueueTicketInput) {
    const created = createdTickets(
      await fetchApi<QueueTicket | QueueTicket[]>("/queue", { method: "POST", body: JSON.stringify(toCreatePayload(input)) }),
    );
    return created[0];
  },

  async addTickets(tickets: Array<CreateQueueTicketInput | QueueTicket>) {
    if (!tickets.length) return [];
    if (tickets.length === 1) {
      const created = await this.create(tickets[0]);
      return created ? [created] : [];
    }
    return createdTickets(
      await fetchApi<QueueTicket[] | QueueTicket>("/queue", {
        method: "POST",
        body: JSON.stringify({ tickets: tickets.map(toCreatePayload) }),
      }),
    );
  },

  async call(id: string) {
    return asTicket(await fetchApi<QueueTicket>(`/queue/${id}/call`, { method: "PATCH" }));
  },

  async startTriage(id: string) {
    return asTicket(await fetchApi<QueueTicket>(`/queue/${id}/start-triage`, { method: "PATCH" }));
  },

  async complete(id: string) {
    await fetchApi<QueueTicket | boolean>(`/queue/${id}/complete`, { method: "PATCH" });
    return true;
  },

  async route(id: string, department: string) {
    await fetchApi<QueueTicket | boolean>(`/queue/${id}/route`, {
      method: "PATCH",
      body: JSON.stringify({ department }),
    });
    return true;
  },
};

export function queueApiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export type { QueueTicket };
