export interface ApiEnvelope<T> {
  statusCode: number;
  message?: string;
  data: T;
}

export interface ApiErrorEnvelope {
  statusCode: number;
  message: string | string[];
  error: string;
  path?: string;
  timestamp?: string;
}

export interface AuthUser {
  id: number;
  username?: string;
  name?: string;
  email: string;
}

export interface LoginResponse {
  access_token: string;
  user: AuthUser;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export type SupportedLocale = "vi" | "en";
export const DEFAULT_LOCALE: SupportedLocale = "vi";

export class ApiClientError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null; locale?: SupportedLocale } = {},
): Promise<T> {
  const { token, locale = DEFAULT_LOCALE, headers, ...rest } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "Accept-Language": locale,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const errBody = payload as ApiErrorEnvelope | null;
    const rawMsg = errBody?.message;
    const msg = Array.isArray(rawMsg)
      ? rawMsg.join(", ")
      : rawMsg || `Request failed (${response.status})`;
    throw new ApiClientError(response.status, msg);
  }

  const envelope = payload as ApiEnvelope<T>;
  return envelope.data;
}

export async function loginRequest(
  username: string,
  password: string,
): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function refreshSessionRequest(): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/auth/refresh", {
    method: "POST",
  });
}
