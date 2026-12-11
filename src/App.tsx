import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  clearSession, currentAccount, downloadLedgerPdf, getEntries, getSummary, logout, readSession, requestCode,
  saveSession, verifyCode, verifyEmailAddress, type Entry, type Session, type Summary,
} from "./api";
import { indianMobileInput, isEligibleDiaryAccount, needsProfilePrompt, normalizePhone } from "./diary";
import { Dashboard } from "./Dashboard";
import { ProfilePrompt } from "./ProfilePrompt";

type View = "loading" | "login" | "code" | "ledger";
const OTP_LENGTH = 6;
const OTP_RESEND_COOLDOWN_MS = 60_000; // Matches the diary OTP cooldown in nexa-server.
const emptyOtp = () => Array<string>(OTP_LENGTH).fill("");

function ErrorNote({ message }: { message: string }) {
  return <div className="error-note" role="alert">{message}</div>;
}

function Arrow() {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 10h13m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function App() {
  const [view, setView] = useState<View>("loading");
  const [phoneInput, setPhoneInput] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState<string[]>(emptyOtp);
  const otpInputs = useRef<(HTMLInputElement | null)[]>([]);
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [clockNow, setClockNow] = useState(Date.now());
  const [session, setSession] = useState<Session | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [profileDismissed, setProfileDismissed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");
  const [verificationFailed, setVerificationFailed] = useState(false);

  const loadLedger = useCallback(async (token: string, nextPage = 1) => {
    const [nextSummary, nextEntries] = await Promise.all([getSummary(token), getEntries(token, nextPage)]);
    setSummary(nextSummary);
    setEntries(nextEntries.entries);
    setPage(nextPage);
    setTotalPages(nextEntries.meta.totalPages);
  }, []);

  useEffect(() => {
    let live = true;
    const linkToken = new URLSearchParams(window.location.search).get("token");
    let verification = Promise.resolve();
    if (linkToken && window.location.pathname === "/verify-email") {
      window.history.replaceState(null, "", "/");
      verification = verifyEmailAddress(linkToken).then(
        () => { if (live) setVerificationMessage("Email verified. Diary emails will begin with your next collection action."); },
        (cause) => { if (live) { setVerificationFailed(true); setVerificationMessage(cause instanceof Error ? cause.message : "This verification link could not be used."); } },
      );
    }
    const saved = readSession();
    if (!saved) {
      setView("login");
      return;
    }
    void (async () => {
      try {
        await verification;
        const account = await currentAccount(saved.token);
        if (!isEligibleDiaryAccount(account)) throw new Error("This account cannot access the diary portal.");
        await loadLedger(saved.token);
        if (live) { setSession({ ...saved, account }); setView("ledger"); }
      } catch (cause) {
        clearSession();
        if (live) { setError(cause instanceof Error ? cause.message : "Sign in again."); setView("login"); }
      }
    })();
    return () => { live = false; };
  }, [loadLedger]);

  useEffect(() => {
    if (view !== "code" || resendAvailableAt <= Date.now()) return;
    const interval = window.setInterval(() => setClockNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, [view, resendAvailableAt]);

  const resendSeconds = Math.max(0, Math.ceil((resendAvailableAt - clockNow) / 1_000));

  function enterOtpDigits(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, OTP_LENGTH - index);
    if (!digits) { setOtp((current) => current.map((digit, position) => position === index ? "" : digit)); return; }
    setOtp((current) => {
      const next = [...current];
      for (let offset = 0; offset < digits.length; offset++) next[index + offset] = digits.charAt(offset);
      return next;
    });
    otpInputs.current[Math.min(index + digits.length, OTP_LENGTH - 1)]?.focus();
  }

  function handleOtpKey(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      const target = otp[index] ? index : Math.max(0, index - 1);
      setOtp((current) => current.map((digit, position) => position === target ? "" : digit));
      otpInputs.current[Math.max(0, target - 1)]?.focus();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault(); otpInputs.current[Math.max(0, index - 1)]?.focus();
    } else if (event.key === "ArrowRight") {
      event.preventDefault(); otpInputs.current[Math.min(OTP_LENGTH - 1, index + 1)]?.focus();
    }
  }

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizePhone(phoneInput);
    if (!normalized) { setError("Enter a valid 10 digit Indian mobile number."); return; }
    if (normalized === phone && resendAvailableAt > Date.now()) { setClockNow(Date.now()); setView("code"); setError(""); return; }
    setBusy(true); setError("");
    try {
      await requestCode(normalized);
      setPhone(normalized);
      setOtp(emptyOtp());
      const now = Date.now(); setClockNow(now); setResendAvailableAt(now + OTP_RESEND_COOLDOWN_MS);
      setView("code");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not send the code."); }
    finally { setBusy(false); }
  }

  async function resendCode() {
    if (busy || Date.now() < resendAvailableAt) return;
    setBusy(true); setError("");
    try {
      await requestCode(phone);
      setOtp(emptyOtp());
      const now = Date.now(); setClockNow(now); setResendAvailableAt(now + OTP_RESEND_COOLDOWN_MS);
      otpInputs.current[0]?.focus();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not request a new code."); }
    finally { setBusy(false); }
  }

  async function confirmCode(event: FormEvent) {
    event.preventDefault();
    const code = otp.join("");
    if (!/^\d{6}$/.test(code)) { setError("Enter the 6 digit code."); return; }
    setBusy(true); setError("");
    try {
      const nextSession = await verifyCode(phone, code);
      if (!isEligibleDiaryAccount(nextSession.account)) {
        void logout(nextSession.token).catch(() => undefined);
        throw new Error("This account cannot access the diary portal.");
      }
      await loadLedger(nextSession.token);
      saveSession(nextSession);
      setSession(nextSession);
      setProfileDismissed(false);
      setView("ledger");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not verify the code."); }
    finally { setBusy(false); }
  }

  async function signOut() {
    const token = session?.token;
    clearSession(); setSession(null); setSummary(null); setEntries([]); setOtp(emptyOtp()); setView("login"); setError(""); setProfileDismissed(false); setProfileOpen(false);
    if (token) void logout(token).catch(() => undefined);
  }

  async function changePage(nextPage: number) {
    if (!session || busy || nextPage < 1 || nextPage > totalPages || nextPage === page) return;
    setBusy(true); setError("");
    try { await loadLedger(session.token, nextPage); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load this page."); }
    finally { setBusy(false); }
  }

  async function refreshLedger() {
    if (!session || busy) return;
    setBusy(true); setError("");
    try { await loadLedger(session.token); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not refresh your record."); }
    finally { setBusy(false); }
  }

  return <div className="site-shell">
    {verificationMessage && <div className={`verification-banner${verificationFailed ? " is-error" : ""}`} role={verificationFailed ? "alert" : "status"}>{verificationMessage}</div>}
    {view === "loading" && <main className="loading-state" role="status">Opening your cash record…</main>}
    {(view === "login" || view === "code") && <main className="auth-layout">
      <section className="auth-card" aria-labelledby="sign-in-heading"><h2 id="sign-in-heading">{view === "login" ? "Welcome back" : "Enter your code"}</h2><p className="auth-card__subheading">{view === "login" ? "Sign in to open your diary." : `We sent a code to ${phone}.`}</p>
        {view === "login" ? <form onSubmit={sendCode}>
          <label className="field-label" htmlFor="phone">Mobile number</label><div className="phone-field"><input id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="Enter a 10-digit mobile number" placeholder="9876543210" value={phoneInput} onChange={(event) => setPhoneInput(indianMobileInput(event.target.value))} required /></div>
          {error && <ErrorNote message={error} />}
          <button className="primary-button" disabled={busy}>{busy ? "Sending code…" : "Login"}<Arrow /></button>
        </form> : <form onSubmit={confirmCode}>
          <label className="field-label" htmlFor="otp-0">One-time code</label>
          <div className="otp-boxes" role="group" aria-label="Six-digit one-time code">{otp.map((digit, index) => <input key={index} id={`otp-${index}`} ref={(element) => { otpInputs.current[index] = element; }} className="otp-box" type="text" inputMode="numeric" autoComplete={index === 0 ? "one-time-code" : "off"} maxLength={6} value={digit} aria-label={`Code digit ${index + 1}`} onFocus={(event) => event.currentTarget.select()} onChange={(event) => enterOtpDigits(index, event.target.value)} onKeyDown={(event) => handleOtpKey(index, event)} onPaste={(event) => { event.preventDefault(); enterOtpDigits(index, event.clipboardData.getData("text")); }} />)}</div>
          <div className="otp-resend"><span>Code expires after 5 minutes.</span><button type="button" onClick={() => void resendCode()} disabled={busy || resendSeconds > 0}>{resendSeconds > 0 ? `Resend in ${String(Math.floor(resendSeconds / 60)).padStart(2, "0")}:${String(resendSeconds % 60).padStart(2, "0")}` : "Resend code"}</button></div>
          {error && <ErrorNote message={error} />}
          <button className="primary-button" disabled={busy}>{busy ? "Verifying…" : "Verify"}<Arrow /></button><button className="back-button" type="button" onClick={() => { setView("login"); setOtp(emptyOtp()); setError(""); }}>Change number</button>
        </form>}
        <p className="card-help">Can’t sign in or receive a code? <a href="mailto:support@nexashopping.in?subject=NexaShopping%20Diary%20sign-in%20help">Contact support</a> at support@nexashopping.in.</p>
      </section>
    </main>}
    {view === "ledger" && summary && <Dashboard summary={summary} entries={entries} page={page} totalPages={totalPages} busy={busy} error={error} onPageChange={(nextPage) => void changePage(nextPage)} onRefresh={() => void refreshLedger()} onDownload={() => session ? downloadLedgerPdf(session.token) : Promise.reject(new Error("Sign in again to download your ledger."))} onEditProfile={() => { setProfileOpen(true); setProfileDismissed(false); }} onSignOut={() => void signOut()} profileIncomplete={session ? needsProfilePrompt(session.account) : false} />}
    {view === "ledger" && session && (profileOpen || (needsProfilePrompt(session.account) && !profileDismissed)) && <ProfilePrompt account={session.account} token={session.token} onClose={() => { setProfileDismissed(true); setProfileOpen(false); }} onUpdated={(account) => { const nextSession = { ...session, account }; saveSession(nextSession); setSession(nextSession); void loadLedger(session.token); }} />}
    {view !== "ledger" && <footer className="footer"><span>© {new Date().getFullYear()} NexaShopping. All rights reserved.</span><span>Made in India · Payments via PhonePe</span></footer>}
  </div>;
}
