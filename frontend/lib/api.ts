/**
 * Shared client-side helpers for communicating with the Laravel Sanctum API
 * and persisting the current user's session token in localStorage.
 */

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

export interface LoginResponse {
  message: string;
  user: AuthUser;
  access_token: string;
  token_type: string;
}

export interface RegisterResponse {
  message: string;
  user: AuthUser;
}

const TOKEN_STORAGE_KEY = "openlibrary_access_token";
const USER_STORAGE_KEY = "openlibrary_auth_user";
const AUTH_CHANGE_EVENT = "openlibrary-auth-change";

let cachedUserRaw: string | null = null;
let cachedUserObj: AuthUser | null = null;

function emitAuthChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function subscribeToAuth(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(AUTH_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(AUTH_CHANGE_EVENT, callback);
  };
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

/**
 * Returns a referentially stable AuthUser snapshot for useSyncExternalStore.
 */
export function getStoredUserSnapshot(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_STORAGE_KEY);
  if (raw === cachedUserRaw) {
    return cachedUserObj;
  }
  cachedUserRaw = raw;
  if (!raw) {
    cachedUserObj = null;
    return null;
  }
  try {
    cachedUserObj = JSON.parse(raw) as AuthUser;
  } catch {
    cachedUserObj = null;
  }
  return cachedUserObj;
}

export function saveAuthSession(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  emitAuthChange();
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
  emitAuthChange();
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      message?: string;
      errors?: Record<string, string[]>;
    };
    if (data.errors) {
      const firstError = Object.values(data.errors).flat()[0];
      if (firstError) return firstError;
    }
    if (data.message) return data.message;
  } catch {
    // Fallback when server does not return JSON
  }
  return `Request failed with status ${response.status}.`;
}

export async function loginRequest(
  email: string,
  password: string
): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as LoginResponse;
}

export async function registerRequest(payload: {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}): Promise<RegisterResponse> {
  const response = await fetch(`${API_BASE_URL}/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as RegisterResponse;
}

export async function logoutRequest(token: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/logout`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  if (!response.ok && response.status !== 401) {
    throw new Error(await parseErrorMessage(response));
  }
}
