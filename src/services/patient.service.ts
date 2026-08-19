import { apiErrorMessage, fetchApi, getApiUrl, getAuthToken } from "@/lib/api-client";
import type { Patient, Paginated } from "@/types";

function authHeaders() {
  const token = getAuthToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function compactObject<T extends Record<string, unknown>>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== ""),
  ) as Partial<T>;
}

function sanitizeCreatePayload(input: Record<string, unknown>, force = false) {
  const nextOfKin = input.nextOfKin && typeof input.nextOfKin === "object"
    ? compactObject(input.nextOfKin as Record<string, unknown>)
    : undefined;
  const insurance = input.insurance && typeof input.insurance === "object"
    ? compactObject(input.insurance as Record<string, unknown>)
    : undefined;
  const vitals = input.initialVitals && typeof input.initialVitals === "object"
    ? (input.initialVitals as Record<string, unknown>)
    : undefined;
  const cleanedVitals = vitals
    ? compactObject({
        bloodPressure: vitals.bloodPressure,
        heartRate: vitals.heartRate,
        temperature: vitals.temperature,
        spO2: vitals.spo2 ?? vitals.spO2,
        weightKg: vitals.weightKg,
        heightCm: vitals.heightCm,
      })
    : undefined;

  return compactObject({
    firstName: input.firstName,
    middleName: input.middleName,
    lastName: input.lastName,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    nationalId: input.nationalId,
    occupation: input.occupation,
    phone: input.phone,
    email: input.email,
    address: input.address,
    bloodGroup: input.bloodGroup,
    allergies: Array.isArray(input.allergies) && input.allergies.length ? input.allergies : undefined,
    chronicConditions: input.chronicConditions,
    nextOfKin: nextOfKin && Object.keys(nextOfKin).length ? nextOfKin : undefined,
    insurance: insurance && Object.keys(insurance).length ? insurance : undefined,
    status: input.status,
    initialVitals: cleanedVitals && Object.keys(cleanedVitals).length ? cleanedVitals : undefined,
    force: force || undefined,
  });
}

export const patientService = {
  async list(params: { page?: number; pageSize?: number; query?: string; department?: string; status?: string } = {}) {
    const url = new URL(getApiUrl("/patients"));
    if (params.page) url.searchParams.set("page", String(params.page));
    if (params.pageSize) url.searchParams.set("pageSize", String(params.pageSize));
    if (params.query) url.searchParams.set("query", params.query);
    if (params.department && params.department !== "All Departments") url.searchParams.set("department", params.department);
    if (params.status && params.status !== "All Status") url.searchParams.set("status", params.status);

    return fetchApi<Paginated<Patient>>(url.toString());
  },
  async get(id: string | number) {
    return fetchApi<Patient>(`/patients/${id}`);
  },
  async create(input: Record<string, unknown>, force = false) {
    const res = await fetch(getApiUrl("/patients"), {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(sanitizeCreatePayload(input, force)),
    });

    if (res.status === 409) {
      throw new Error("409_CONFLICT");
    }

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(apiErrorMessage(json, `Failed to create patient (${res.status})`));
    }
    return ((json && typeof json === "object" && "data" in json ? json.data : json) as Patient);
  },
};
