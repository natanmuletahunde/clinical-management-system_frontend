import { fetchApi } from "@/lib/api-client";
import type { Appointment, DoctorSchedule } from "@/types";
export { queueService } from "@/services/queue.service";
export type { QueueTicket } from "@/types";

export interface Doctor {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  name: string;
  departmentId: number | null;
  department: string | null;
}

export type BookAppointmentInput = {
  patientId: number;
  doctorId?: number;
  department?: string;
  date: string;
  time: string;
  type?: Appointment["type"];
  notes?: string;
};

function appointmentBody(input: BookAppointmentInput) {
  const body: Record<string, unknown> = {
    patientId: Number(input.patientId),
    date: input.date,
    time: input.time,
  };
  if (input.doctorId && input.doctorId >= 1) body.doctorId = Number(input.doctorId);
  if (input.department) body.department = input.department;
  if (input.type) body.type = input.type;
  if (input.notes !== undefined) body.notes = input.notes;
  return body;
}

export const appointmentService = {
  async list(params: { tab?: string; query?: string; department?: string; status?: string; page?: number; pageSize?: number } = {}) {
    const queryParams = new URLSearchParams();
    if (params.tab) queryParams.append("tab", params.tab);
    if (params.query) queryParams.append("query", params.query);
    if (params.department && !params.department.startsWith("All")) queryParams.append("department", params.department);
    if (params.status && !params.status.includes("All")) queryParams.append("status", params.status);
    if (params.page) queryParams.append("page", params.page.toString());
    if (params.pageSize) queryParams.append("pageSize", params.pageSize.toString());

    return fetchApi<any>(`/appointments?${queryParams.toString()}`);
  },
  async create(input: BookAppointmentInput) {
    return fetchApi<Appointment>("/appointments", {
      method: "POST",
      body: JSON.stringify(appointmentBody(input)),
    });
  },
  async get(id: number) {
    return fetchApi<Appointment>(`/appointments/${id}`);
  },
  async update(id: number, input: BookAppointmentInput) {
    return fetchApi<Appointment>(`/appointments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(appointmentBody(input)),
    });
  },
  async updateStatus(id: number, status: string) {
    return fetchApi(`/appointments/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  async getSchedules() {
    return fetchApi<DoctorSchedule[]>("/schedules");
  },
  async getDoctors() {
    return fetchApi<Doctor[]>("/appointments/doctors");
  },
};

