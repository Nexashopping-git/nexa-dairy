import assert from "node:assert/strict";
import { after, test } from "node:test";
import { requestCode, requestEmailVerification, updateCustomerName, verifyCode, verifyEmailAddress } from "./api.ts";

const originalFetch = globalThis.fetch;
after(() => { globalThis.fetch = originalFetch; });

test("diary OTP calls only the existing-account sign-in routes", async () => {
  const calls: { url: string; body: unknown }[] = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), body: JSON.parse(String(options?.body)) });
    const data = calls.length === 1 ? { ok: true } : { token: "token", expiresAt: "2099-01-01T00:00:00.000Z", account: { id: "a", name: null, phone: "+919876543210", role: "CUSTOMER", status: "ACTIVE" } };
    return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  await requestCode("+919876543210");
  await verifyCode("+919876543210", "123456");
  assert.deepEqual(calls.map((call) => new URL(call.url).pathname), ["/api/v1/auth/diary/otp/request", "/api/v1/auth/diary/otp/verify"]);
  assert.deepEqual(calls[0]?.body, { phone: "+919876543210" });
  assert.deepEqual(calls[1]?.body, { phone: "+919876543210", otp: "123456" });
});

test("diary profile saves a name and requests email verification without changing phone login", async () => {
  const calls: { path: string; method: string; body: unknown; authorization: string | null }[] = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ path: new URL(String(url)).pathname, method: options?.method ?? "GET", body: options?.body ? JSON.parse(String(options.body)) : null, authorization: new Headers(options?.headers).get("Authorization") });
    return new Response(JSON.stringify({ success: true, data: {} }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  await updateCustomerName("session-token", "Anita");
  await requestEmailVerification("session-token", "anita@example.com");
  await verifyEmailAddress("one-time-link-token");
  assert.deepEqual(calls, [
    { path: "/api/v1/customer/profile", method: "PATCH", body: { name: "Anita" }, authorization: "Bearer session-token" },
    { path: "/api/v1/diary/me/email-verification", method: "POST", body: { email: "anita@example.com" }, authorization: "Bearer session-token" },
    { path: "/api/v1/diary/email/verify", method: "POST", body: { token: "one-time-link-token" }, authorization: null },
  ]);
});
