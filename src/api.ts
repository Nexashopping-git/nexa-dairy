const API_BASE = (import.meta.env?.VITE_API_URL || "http://localhost:8787").replace(/\/$/, "");

export type Account = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  emailVerified: boolean;
  role: string;
  status: string;
};
export type Session = { token: string; expiresAt: string; account: Account };
export type Summary = {
  account: Account;
  approvedTotal: string;
  currency: "INR";
  approvedEntryCount: number;
  monthlyTrend?: { month: string; approvedAmount: string; approvedCount: number }[];
  collection: { installmentNumber: number; nextDueAt: string; status: "UPCOMING" | "MISSED" | "PENDING_REVIEW" } | null;
  plan: { monthlyReferenceAmount: string; durationMonths: number; currency: "INR"; description: string };
};
export type Entry = {
  id: string;
  referenceCode: string;
  customer: { id: string; name: string | null; phone: string | null };
  collectorDistributor: { id: string; name: string | null; phone: string | null } | null;
  amount: string;
  currency: "INR";
  cashReceivedAt: string;
  approvedAt: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED" | "REVERSED";
  notes: string | null;
  reason: string | null;
};
export type EntryPage = { entries: Entry[]; meta: { page: number; limit: number; total: number; totalPages: number } };

const SESSION_KEY = "nexa-diary-session";

type Envelope<T> = { success: true; data: T; meta?: EntryPage["meta"] };

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<Envelope<T>> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error("Your session has expired. Sign in again.");
    if (response.status === 429) throw new Error("Too many attempts. Please wait and try again.");
    let message = "The request could not be completed. Please try again.";
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch { /* keep the readable fallback */ }
    throw new Error(message);
  }
  return (await response.json()) as Envelope<T>;
}

export async function requestCode(phone: string): Promise<void> {
  await request("/api/v1/auth/diary/otp/request", { method: "POST", body: JSON.stringify({ phone }) });
}

export async function verifyCode(phone: string, otp: string): Promise<Session> {
  const response = await request<Session>("/api/v1/auth/diary/otp/verify", { method: "POST", body: JSON.stringify({ phone, otp }) });
  return response.data;
}

export async function currentAccount(token: string): Promise<Account> {
  const response = await request<{ account: Account }>("/api/v1/auth/me", {}, token);
  return response.data.account;
}

export async function updateCustomerName(token: string, name: string): Promise<void> {
  await request("/api/v1/customer/profile", { method: "PATCH", body: JSON.stringify({ name }) }, token);
}

export async function updateDistributorName(token: string, accountId: string, name: string): Promise<void> {
  await request(`/api/v1/accounts/${encodeURIComponent(accountId)}`, { method: "PATCH", body: JSON.stringify({ name }) }, token);
}

export async function requestEmailVerification(token: string, email: string): Promise<void> {
  await request("/api/v1/diary/me/email-verification", { method: "POST", body: JSON.stringify({ email }) }, token);
}

export async function verifyEmailAddress(token: string): Promise<void> {
  await request("/api/v1/diary/email/verify", { method: "POST", body: JSON.stringify({ token }) });
}

export async function getSummary(token: string): Promise<Summary> {
  const response = await request<Summary>("/api/v1/diary/me/summary", {}, token);
  return response.data;
}

export async function getEntries(token: string, page: number): Promise<EntryPage> {
  const response = await request<{ entries: Entry[] }>(`/api/v1/diary/me/entries?page=${page}&limit=10`, {}, token);
  return { entries: response.data.entries, meta: response.meta ?? { page, limit: 10, total: response.data.entries.length, totalPages: page } };
}

export async function downloadLedgerPdf(token: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/v1/diary/me/ledger.pdf`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) {
    if (response.status === 401) throw new Error("Your session has expired. Sign in again.");
    throw new Error("Could not download the diary ledger. Please try again.");
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = `nexa-diary-ledger-${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function logout(token: string): Promise<void> {
  await request("/api/v1/auth/logout", { method: "POST" }, token);
}

export function readSession(): Session | null {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (!stored) return null;
    const session = JSON.parse(stored) as Session;
    if (!session.token || Date.parse(session.expiresAt) <= Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
}
