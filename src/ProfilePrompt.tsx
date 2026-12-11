import { useState, type FormEvent } from "react";
import { currentAccount, requestEmailVerification, updateCustomerName, updateDistributorName, type Account } from "./api";

export function ProfilePrompt({ account, token, onUpdated, onClose }: {
  account: Account;
  token: string;
  onUpdated: (account: Account) => void;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(account.name ?? "");
  const [email, setEmail] = useState(account.email ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const isCustomer = account.role === "CUSTOMER";

  function cancelEdit() {
    setName(account.name ?? "");
    setEmail(account.email ?? "");
    setEditing(false);
    setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) { setError("Enter your name."); return; }
    if (isCustomer && !cleanEmail) { setError("Enter an email address."); return; }
    const nameChanged = cleanName !== account.name;
    const emailNeedsVerification = isCustomer && (cleanEmail !== account.email || !account.emailVerified);
    if (!nameChanged && !emailNeedsVerification) { setEditing(false); return; }

    setBusy(true); setError(""); setNotice("");
    try {
      if (isCustomer && nameChanged) await updateCustomerName(token, cleanName);
      if (emailNeedsVerification) await requestEmailVerification(token, cleanEmail);
      if (!isCustomer && nameChanged) await updateDistributorName(token, account.id, cleanName);
      const updated = await currentAccount(token);
      onUpdated(updated);
      setName(updated.name ?? cleanName);
      if (!emailNeedsVerification) setEmail(updated.email ?? "");
      setVerificationPending(emailNeedsVerification);
      setNotice(emailNeedsVerification
        ? "Check your inbox and open the verification link. Diary emails will start with your next collection action."
        : "Profile updated.");
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile. Please try again.");
    } finally { setBusy(false); }
  }

  async function refreshVerification() {
    setBusy(true); setError("");
    try {
      const updated = await currentAccount(token);
      onUpdated(updated);
      if (updated.emailVerified && updated.email === email.trim().toLowerCase()) {
        setVerificationPending(false);
        setEmail(updated.email ?? "");
        setNotice("Email verified.");
      } else {
        setNotice("This email is still awaiting verification. Open the link we sent, then check again.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not check email verification.");
    } finally { setBusy(false); }
  }

  return <div className="profile-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title" onKeyDown={(event) => { if (event.key === "Escape" && !busy) onClose(); }}>
      <div className="profile-dialog__head"><div><p className="section-kicker">YOUR DETAILS</p><h2 id="profile-title">My profile</h2></div><button type="button" className="profile-dialog__close" aria-label="Close profile" onClick={onClose} disabled={busy}>×</button></div>
      <p className="profile-dialog__intro">{editing ? "Update your details below." : "Review your details. Select Edit profile to make changes."}</p>
      <form onSubmit={save}>
        <label className="field-label" htmlFor="profile-name">Name</label><input id="profile-name" autoComplete="name" maxLength={120} value={!editing && !name ? "Not added" : name} onChange={(event) => setName(event.target.value)} readOnly={!editing} required={editing} />
        <label className="field-label" htmlFor="profile-phone">Verified mobile number</label><input id="profile-phone" value={account.phone ?? "Not available"} readOnly />
        <label className="field-label" htmlFor="profile-email">Email address</label><input id="profile-email" type="email" autoComplete="email" maxLength={320} value={!editing && !email ? "Not added" : email} onChange={(event) => setEmail(event.target.value)} readOnly={!editing || !isCustomer} required={editing && isCustomer} />
        {account.emailVerified && email.trim().toLowerCase() === account.email && <p className="profile-dialog__verified">Email verified</p>}
        {!isCustomer && <p className="profile-dialog__help">Your distributor email is managed by your admin. Contact support to change it.</p>}
        {error && <p className="error-note" role="alert">{error}</p>}
        {notice && <p className="profile-dialog__notice" role="status">{notice}</p>}
        {verificationPending && <button type="button" className="profile-dialog__check" onClick={refreshVerification} disabled={busy}>I verified my email — check again</button>}
        <div className="profile-dialog__actions">{editing ? <><button type="button" className="back-button" onClick={cancelEdit} disabled={busy}>Cancel</button><button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></> : <><button type="button" className="back-button" onClick={onClose}>Close</button><button type="button" className="primary-button" onClick={() => { setEditing(true); setError(""); }}>Edit profile</button></>}</div>
      </form>
    </section>
  </div>;
}
