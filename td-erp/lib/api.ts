export interface ApiEnvelope<T> {
  statusCode: number;
  message?: string;
  data: T;
}

export interface ApiErrorEnvelope {
  statusCode: number;
  message: string | string[];
  error: string;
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

export type SupportedLocale = "vi" | "en";
export const DEFAULT_LOCALE: SupportedLocale = "vi";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

const TOKEN_KEY = "td_erp_access_token";
const USER_KEY = "td_erp_user";

let memoryToken: string | null = null;
let refreshLock: Promise<string | null> | null = null;
let onAuthExpired: (() => void) | null = null;

export function setOnAuthExpired(handler: (() => void) | null) {
  onAuthExpired = handler;
}

export function getAccessToken(): string | null {
  if (memoryToken) return memoryToken;
  if (typeof window !== "undefined") {
    memoryToken = sessionStorage.getItem(TOKEN_KEY);
  }
  return memoryToken;
}

export function saveAuthSession(token: string, user: AuthUser) {
  memoryToken = token;
  if (typeof window !== "undefined") {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function clearAuthSession() {
  memoryToken = null;
  if (typeof window !== "undefined") {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  }
}

export function getSavedUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export class ApiClientError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (!refreshLock) {
    refreshLock = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "Accept-Language": DEFAULT_LOCALE,
          },
        });
        if (!res.ok) return null;
        const body = (await res.json()) as ApiEnvelope<LoginResponse>;
        if (!body?.data?.access_token) return null;
        saveAuthSession(body.data.access_token, body.data.user);
        return body.data.access_token;
      } catch {
        return null;
      } finally {
        refreshLock = null;
      }
    })();
  }
  return refreshLock;
}

/**
 * Native fetch with request/response interceptors:
 * - Injects Bearer accessToken & Accept-Language automatically.
 * - On 401, refreshes once (single-flight) and retries the original request.
 */
export async function fetchWithInterceptors(
  path: string,
  options: RequestInit & { locale?: SupportedLocale; skipAuth?: boolean } = {},
): Promise<Response> {
  const { locale = DEFAULT_LOCALE, skipAuth = false, headers, ...rest } = options;

  const buildHeaders = (token: string | null): HeadersInit => ({
    "Content-Type": "application/json",
    "Accept-Language": locale,
    ...(!skipAuth && token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  });

  const url = `${API_BASE_URL}${path}`;
  let response = await fetch(url, {
    ...rest,
    credentials: "include",
    headers: buildHeaders(getAccessToken()),
  });

  const isAuthEndpoint =
    path.startsWith("/auth/login") || path.startsWith("/auth/refresh");

  if (response.status === 401 && !skipAuth && !isAuthEndpoint) {
    const newToken = await refreshAccessTokenSingleFlight();
    if (newToken) {
      response = await fetch(url, {
        ...rest,
        credentials: "include",
        headers: buildHeaders(newToken),
      });
    } else {
      clearAuthSession();
      onAuthExpired?.();
    }
  }

  return response;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { locale?: SupportedLocale; skipAuth?: boolean } = {},
): Promise<T> {
  const response = await fetchWithInterceptors(path, options);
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
    skipAuth: true,
    body: JSON.stringify({ username, password }),
  });
}

export async function refreshSessionRequest(): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/auth/refresh", {
    method: "POST",
    skipAuth: true,
  });
}
