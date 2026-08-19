import { delay, paginate } from "@/lib/utils";
import type { Paginated } from "@/types";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

function notifyUnauthorized() {
  unauthorizedListeners.forEach((listener) => listener());
}

function isLoginRequest(path: string) {
  return path.includes("/auth/login");
}

function isSessionProbe(path: string) {
  return path.includes("/auth/me");
}

export async function mockRequest<T>(data: T, ms = 350): Promise<T> {
  await delay(ms);
  return structuredClone(data);
}

export async function mockList<T>(
  items: T[],
  page = 1,
  pageSize = 10,
  ms = 350,
): Promise<Paginated<T>> {
  await delay(ms);
  return paginate(structuredClone(items), page, pageSize);
}

export function getApiUrl(path: string): string {
  const base = API_BASE.endsWith("/") ? API_BASE.slice(0, -1) : API_BASE;
  let p = path.startsWith("/") ? path : `/${path}`;
  if (base.endsWith("/api/v1") && p.startsWith("/api/v1/")) {
    p = p.slice("/api/v1".length);
  }
  const fullPath = base + p;

  if (fullPath.startsWith("http")) {
    return fullPath;
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3001";
  return new URL(fullPath, origin).toString();
}

export function getAuthToken(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = localStorage.getItem("cms.session");
    if (!raw) return "";
    const session = JSON.parse(raw) as { token?: string };
    const token = session.token || "";
    if (token.startsWith("mock.")) return "";
    return token;
  } catch {
    return "";
  }
}

export function apiErrorMessage(json: unknown, fallback: string): string {
  if (!json || typeof json !== "object") return fallback;
  const message = (json as { message?: unknown }).message;
  if (typeof message === "string" && message.trim()) return message;
  if (Array.isArray(message) && message.length) return message.map(String).join(", ");
  return fallback;
}

export async function fetchApi<T>(path: string, options: RequestInit = {}): Promise<T> {
  const loginRequest = isLoginRequest(path);
  const token = loginRequest ? "" : getAuthToken();
  const headers = new Headers(options.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!headers.has("Content-Type") && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  const url = path.startsWith("http") ? path : getApiUrl(path);
  const response = await fetch(url, { ...options, headers });

  const json = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && !loginRequest && !isSessionProbe(path)) {
      notifyUnauthorized();
    }
    throw new ApiError(apiErrorMessage(json, `Request failed (${response.status})`), response.status);
  }

  return unwrapApiPayload<T>(json);
}

function unwrapApiPayload<T>(json: unknown): T {
  if (!json || typeof json !== "object") return json as T;
  const payload = json as Record<string, unknown>;
  if (Array.isArray(payload.data) && ("total" in payload || "page" in payload || "pageCount" in payload || "meta" in payload)) {
    const meta = payload.meta && typeof payload.meta === "object" ? (payload.meta as Record<string, unknown>) : undefined;
    return {
      ...payload,
      total: payload.total ?? meta?.total ?? payload.data.length,
      page: payload.page ?? meta?.page ?? 1,
      pageSize: payload.pageSize ?? meta?.limit ?? payload.data.length,
      pageCount: payload.pageCount ?? meta?.totalPages ?? 1,
    } as T;
  }
  if ("data" in payload) {
    return payload.data as T;
  }
  return json as T;
}
