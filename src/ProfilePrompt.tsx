import { useState, type FormEvent } from "react";
import { currentAccount, requestEmailVerification, updateCustomerName, updateDistributorName, type Account } from "./api";

export function ProfilePrompt({ account, token, onUpdated, onClose }: {
  account: Account;
  token: string;
  onUpdated: (account: Account) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(account.name ?? "");
  const [email, setEmail] = useState(account.email ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isCustomer = account.role === "CUSTOMER";

  async function save(event: FormEvent) {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) { setError("Enter your name."); return; }
    if (!account.phone) { setError("Contact support to add your mobile number."); return; }
    if (!cleanEmail) { setError("Enter an email address."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      if (isCustomer && cleanName !== account.name) await updateCustomerName(token, cleanName);
      if (isCustomer && (cleanEmail !== account.email || !account.emailVerified)) {
        await requestEmailVerification(token, cleanEmail);
        setNotice("Check your inbox and open the verification link. Diary emails will start with your next collection action.");
      } else if (!isCustomer && cleanName !== account.name) await updateDistributorName(token, account.id, cleanName);
      onUpdated(await currentAccount(token));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile. Please try again.");
    } finally { setBusy(false); }
  }

  async function refreshVerification() {
    setBusy(true); setError("");
    try {
      const updated = await currentAccount(token);
      onUpdated(updated);
      if (!updated.emailVerified) setNotice("This email is still awaiting verification. Open the link we sent, then check again.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not check email verification.");
    } finally { setBusy(false); }
  }

  return <div className="profile-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title" onKeyDown={(event) => { if (event.key === "Escape" && !busy) onClose(); }}>
      <div className="profile-dialog__head"><div><p className="section-kicker">YOUR DETAILS</p><h2 id="profile-title">Complete your profile</h2></div><button type="button" className="profile-dialog__close" aria-label="Close profile" onClick={onClose} disabled={busy}>×</button></div>
      <p className="profile-dialog__intro">Add your details to receive collection receipts and monthly reminders.</p>
      <form onSubmit={save}>
        <label className="field-label" htmlFor="profile-name">Name</label><input id="profile-name" autoComplete="name" maxLength={120} value={name} onChange={(event) => setName(event.target.value)} required autoFocus />
        <label className="field-label" htmlFor="profile-phone">Verified mobile number</label><input id="profile-phone" value={account.phone ?? "Not available"} readOnly />
        <label className="field-label" htmlFor="profile-email">Email address</label><input id="profile-email" type="email" autoComplete="email" maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} readOnly={!isCustomer} required />
        {account.emailVerified && email.trim().toLowerCase() === account.email && <p className="profile-dialog__verified">Email verified</p>}
        {!isCustomer && <p className="profile-dialog__help">Your distributor email is managed by your admin. Contact support to change it.</p>}
        {error && <p className="error-note" role="alert">{error}</p>}
        {notice && <p className="profile-dialog__notice" role="status">{notice}</p>}
        {notice && <button type="button" className="profile-dialog__check" onClick={refreshVerification} disabled={busy}>I verified my email — check again</button>}
        <div className="profile-dialog__actions"><button type="button" className="back-button" onClick={onClose} disabled={busy}>Later</button><button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save details"}</button></div>
      </form>
    </section>
  </div>;
}
