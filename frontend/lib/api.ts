import { clearToken, getToken, logout, setStoredUser, type UserProfile } from "./auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (res.status === 401) {
    logout();
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new ApiError(401, "Unauthorized");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    const detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    throw new ApiError(res.status, detail || "Request failed");
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface Resource {
  id: number;
  title: string;
  description: string | null;
  capacity: number;
  location: string | null;
  status: string;
  category_id: number | null;
  category_name: string | null;
  created_at: string;
}

export interface Slot {
  id: number;
  resource_id: number;
  start_time: string;
  end_time: string;
  status: string;
}

export interface SlotsPage {
  items: Slot[];
  total: number;
  page: number;
  page_size: number;
}

export interface Booking {
  id: number;
  user_id: number;
  slot_id: number;
  status: string;
  note: string | null;
  confirmed_at: string | null;
  created_at: string;
  resource_title: string | null;
  slot_start: string | null;
  slot_end: string | null;
  user_email: string | null;
}

export interface HoldResponse {
  slot_id: number;
  expires_at: string;
}

export const api = {
  register: (email: string, password: string, full_name?: string) =>
    request<TokenResponse>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name }),
    }, false),

  login: (email: string, password: string) =>
    request<TokenResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }, false),

  me: () => request<UserProfile>("/api/v1/auth/me"),

  resources: () => request<Resource[]>("/api/v1/resources"),

  createResource: (data: {
    title: string;
    description?: string;
    capacity?: number;
    location?: string;
    category_id?: number;
  }) =>
    request<Resource>("/api/v1/resources", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  deactivateResource: (id: number) =>
    request<Resource>(`/api/v1/resources/${id}`, { method: "DELETE" }),

  generateSlots: (
    resourceId: number,
    data: {
      start_date: string;
      end_date: string;
      slot_duration_minutes?: number;
      start_hour?: number;
      end_hour?: number;
    },
  ) =>
    request<{ created: number }>(`/api/v1/resources/${resourceId}/slots/generate`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  slots: (params: {
    resource_id?: number;
    date?: string;
    status?: string;
    page?: number;
    page_size?: number;
  }) => {
    const q = new URLSearchParams();
    if (params.resource_id) q.set("resource_id", String(params.resource_id));
    if (params.date) q.set("date", params.date);
    if (params.status) q.set("status", params.status);
    if (params.page) q.set("page", String(params.page));
    if (params.page_size) q.set("page_size", String(params.page_size));
    return request<SlotsPage>(`/api/v1/slots?${q.toString()}`);
  },

  hold: (slot_id: number) =>
    request<HoldResponse>("/api/v1/bookings/hold", {
      method: "POST",
      body: JSON.stringify({ slot_id }),
    }),

  confirm: (slot_id: number, note?: string) =>
    request<Booking>("/api/v1/bookings/confirm", {
      method: "POST",
      body: JSON.stringify({ slot_id, note }),
    }),

  myBookings: () => request<Booking[]>("/api/v1/bookings/my"),

  cancelBooking: (id: number) =>
    request<Booking>(`/api/v1/bookings/${id}`, { method: "DELETE" }),

  adminBookings: (search?: string) => {
    const q = search ? `?search=${encodeURIComponent(search)}` : "";
    return request<Booking[]>(`/api/v1/admin/bookings${q}`);
  },

  adminUsers: () => request<UserProfile[]>("/api/v1/admin/users"),

  updateUserRole: (id: number, role: string) =>
    request<UserProfile>(`/api/v1/admin/users/${id}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }),
};

export async function loginAndStore(email: string, password: string): Promise<UserProfile> {
  const { access_token } = await api.login(email, password);
  const { setToken } = await import("./auth");
  setToken(access_token);
  const user = await api.me();
  setStoredUser(user);
  return user;
}

export async function registerAndStore(
  email: string,
  password: string,
  full_name?: string,
): Promise<UserProfile> {
  const { access_token } = await api.register(email, password, full_name);
  const { setToken } = await import("./auth");
  setToken(access_token);
  const user = await api.me();
  setStoredUser(user);
  return user;
}
