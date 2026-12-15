/**
 * Shared client-side helpers and TypeScript models for the OpenLibrary Redesign API.
 */

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api";

export type UserRole = "admin" | "patron";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role?: UserRole;
}

export function isAdminUser(user: AuthUser | null | undefined): boolean {
  return user?.role === "admin";
}

export interface Book {
  id: number;
  open_library_key: string | null;
  isbn: string | null;
  title: string;
  author: string;
  subject: string;
  publication_year: number | null;
  editions_count: number;
  cover_url: string | null;
  description: string | null;
  total_copies: number;
  available_copies: number;
  waitlist_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface OpenLibrarySearchResult {
  open_library_key: string | null;
  isbn: string | null;
  title: string;
  author: string;
  subject: string;
  publication_year: number | null;
  editions_count: number;
  cover_url: string | null;
}

export type BorrowStatus = "borrowed" | "waitlisted" | "returned" | "cancelled";

export interface BorrowRequest {
  id: number;
  user_id: number;
  book_id: number;
  status: BorrowStatus;
  waitlist_position: number | null;
  borrowed_at: string | null;
  due_at: string | null;
  returned_at: string | null;
  created_at?: string;
  updated_at?: string;
  book?: Book;
  user?: AuthUser;
}

export type ReadingShelf =
  | "want_to_read"
  | "currently_reading"
  | "already_read";

export interface ReadingLog {
  id: number;
  user_id: number;
  book_id: number;
  shelf: ReadingShelf;
  current_page: number;
  total_pages: number | null;
  notes: string | null;
  updated_at?: string;
  book?: Book;
}

export type NotificationType =
  | "borrow_confirmed"
  | "waitlist_joined"
  | "waitlist_promoted"
  | "book_returned"
  | "due_reminder";

export interface BookRecommendation {
  book: Book;
  reason: string;
}

export interface RecommendationsResponse {
  source: "gemini" | "catalog-matcher";
  summary: string;
  recommendations: BookRecommendation[];
}

export interface BookSummaryResponse {
  source: "gemini" | "catalog-summary";
  overview: string;
  highlights: string[];
}

export interface UserNotification {
  id: number;
  user_id: number;
  book_id: number | null;
  type: NotificationType;
  title: string;
  message: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  book?: Pick<Book, "id" | "title" | "author"> | null;
}

export interface ContactInquiry {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "open" | "resolved";
  created_at: string;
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
const ALERTS_REFRESH_EVENT = "openlibrary-alerts-refresh";

let cachedUserRaw: string | null = null;
let cachedUserObj: AuthUser | null = null;

function emitAuthChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

export function emitAlertsRefresh(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ALERTS_REFRESH_EVENT));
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

export function subscribeToAlertsRefresh(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(ALERTS_REFRESH_EVENT, callback);
  return () => {
    window.removeEventListener(ALERTS_REFRESH_EVENT, callback);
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
  emitAlertsRefresh();
}

export function updateStoredUser(user: AuthUser): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(user);
  if (window.localStorage.getItem(USER_STORAGE_KEY) === serialized) {
    return;
  }
  window.localStorage.setItem(USER_STORAGE_KEY, serialized);
  emitAuthChange();
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
  emitAuthChange();
  emitAlertsRefresh();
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

async function apiFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    auth?: boolean;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    if (response.status === 401 && options.auth && getStoredToken()) {
      clearAuthSession();
    }
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as T;
}

export async function fetchCurrentUser(): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>("/user", { auth: true });
}

export async function loginRequest(
  email: string,
  password: string
): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/login", {
    method: "POST",
    body: { email, password },
  });
}

export async function registerRequest(payload: {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>("/register", {
    method: "POST",
    body: payload,
  });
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

export async function fetchBooks(params?: {
  q?: string;
  subject?: string;
  availability?: string;
}): Promise<{ books: Book[]; subjects: string[] }> {
  const searchParams = new URLSearchParams();
  if (params?.q?.trim()) searchParams.set("q", params.q.trim());
  if (params?.subject && params.subject !== "all") {
    searchParams.set("subject", params.subject);
  }
  if (params?.availability && params.availability !== "all") {
    searchParams.set("availability", params.availability);
  }
  const suffix = searchParams.toString() ? `?${searchParams.toString()}` : "";
  return apiFetch<{ books: Book[]; subjects: string[] }>(`/books${suffix}`);
}

export async function fetchBookDetail(id: string | number): Promise<{
  book: Book;
  waitlist_count: number;
  user_borrow: BorrowRequest | null;
  user_reading_log: ReadingLog | null;
}> {
  return apiFetch(`/books/${id}`, { auth: true });
}

export async function createBook(payload: {
  open_library_key?: string | null;
  isbn?: string | null;
  title: string;
  author: string;
  subject: string;
  publication_year?: number | null;
  editions_count?: number;
  cover_url?: string | null;
  description?: string | null;
  total_copies: number;
}): Promise<{ message: string; book: Book }> {
  return apiFetch("/books", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export async function updateBook(
  id: number,
  payload: Partial<{
    title: string;
    author: string;
    subject: string;
    publication_year: number | null;
    editions_count: number;
    isbn: string | null;
    cover_url: string | null;
    description: string | null;
    total_copies: number;
  }>
): Promise<{ message: string; book: Book }> {
  return apiFetch(`/books/${id}`, {
    method: "PUT",
    body: payload,
    auth: true,
  });
}

export async function deleteBook(id: number): Promise<{ message: string }> {
  return apiFetch(`/books/${id}`, {
    method: "DELETE",
    auth: true,
  });
}

export async function searchOpenLibrary(
  query: string
): Promise<{ results: OpenLibrarySearchResult[] }> {
  const encoded = encodeURIComponent(query.trim());
  return apiFetch(`/openlibrary/search?q=${encoded}`, { auth: true });
}

export async function borrowBook(bookId: number): Promise<{
  message: string;
  borrow_request: BorrowRequest;
}> {
  const result = await apiFetch<{
    message: string;
    borrow_request: BorrowRequest;
  }>(`/books/${bookId}/borrow`, {
    method: "POST",
    auth: true,
  });
  emitAlertsRefresh();
  return result;
}

export async function fetchMyBorrows(): Promise<{
  borrow_requests: BorrowRequest[];
}> {
  return apiFetch("/my-borrows", { auth: true });
}

export async function fetchAllLoans(): Promise<{
  borrow_requests: BorrowRequest[];
}> {
  return apiFetch("/manage/loans", { auth: true });
}

export async function returnBorrowRequest(borrowRequestId: number): Promise<{
  message: string;
  borrow_request: BorrowRequest;
  promoted_request: BorrowRequest | null;
}> {
  const result = await apiFetch<{
    message: string;
    borrow_request: BorrowRequest;
    promoted_request: BorrowRequest | null;
  }>(`/borrow-requests/${borrowRequestId}/return`, {
    method: "PATCH",
    auth: true,
  });
  emitAlertsRefresh();
  return result;
}

export async function cancelWaitlistRequest(
  borrowRequestId: number
): Promise<{ message: string }> {
  const result = await apiFetch<{ message: string }>(
    `/borrow-requests/${borrowRequestId}`,
    {
      method: "DELETE",
      auth: true,
    }
  );
  emitAlertsRefresh();
  return result;
}

export async function fetchNotifications(): Promise<{
  notifications: UserNotification[];
  unread_count: number;
}> {
  return apiFetch("/notifications", { auth: true });
}

export async function markNotificationRead(notificationId: number): Promise<{
  notification: UserNotification;
}> {
  const result = await apiFetch<{ notification: UserNotification }>(
    `/notifications/${notificationId}/read`,
    {
      method: "PATCH",
      auth: true,
    }
  );
  emitAlertsRefresh();
  return result;
}

export async function markAllNotificationsRead(): Promise<{ message: string }> {
  const result = await apiFetch<{ message: string }>(
    "/notifications/read-all",
    {
      method: "PATCH",
      auth: true,
    }
  );
  emitAlertsRefresh();
  return result;
}

export async function fetchReadingLogs(): Promise<{
  reading_logs: ReadingLog[];
}> {
  return apiFetch("/reading-logs", { auth: true });
}

export async function saveReadingLog(payload: {
  book_id: number;
  shelf: ReadingShelf;
  current_page?: number;
  total_pages?: number | null;
  notes?: string | null;
}): Promise<{ message: string; reading_log: ReadingLog }> {
  return apiFetch("/reading-logs", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export async function updateReadingLog(
  id: number,
  payload: Partial<{
    shelf: ReadingShelf;
    current_page: number;
    total_pages: number | null;
    notes: string | null;
  }>
): Promise<{ message: string; reading_log: ReadingLog }> {
  return apiFetch(`/reading-logs/${id}`, {
    method: "PATCH",
    body: payload,
    auth: true,
  });
}

export async function deleteReadingLog(
  id: number
): Promise<{ message: string }> {
  return apiFetch(`/reading-logs/${id}`, {
    method: "DELETE",
    auth: true,
  });
}

export async function submitContactInquiry(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ message: string; inquiry: ContactInquiry }> {
  return apiFetch("/contact", {
    method: "POST",
    body: payload,
  });
}

export async function fetchContactInquiries(): Promise<{
  inquiries: ContactInquiry[];
}> {
  return apiFetch("/contact-messages", { auth: true });
}

export async function updateContactInquiryStatus(
  id: number,
  status: "open" | "resolved"
): Promise<{ message: string; inquiry: ContactInquiry }> {
  return apiFetch(`/contact-messages/${id}`, {
    method: "PATCH",
    body: { status },
    auth: true,
  });
}

export async function fetchRecommendations(
  query?: string
): Promise<RecommendationsResponse> {
  return apiFetch("/recommendations", {
    method: "POST",
    body: { query: query ?? "" },
    auth: true,
  });
}

export async function fetchBookSummary(
  bookId: number
): Promise<BookSummaryResponse> {
  return apiFetch(`/books/${bookId}/summary`, {
    method: "POST",
  });
}

export async function runDueDateReminders(): Promise<{
  message: string;
  sent_count: number;
}> {
  return apiFetch("/manage/run-due-reminders", {
    method: "POST",
    auth: true,
  });
}
