import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Entry, Summary } from "./api";
import { formatInr } from "./diary";
import "./DashboardHome.css";

type HomeIconName = "wallet" | "check" | "calendar" | "book" | "layers" | "clock" | "arrow" | "refresh" | "receipt" | "download";

function HomeIcon({ name, size = 22 }: { name: HomeIconName; size?: number }) {
  const paths: Record<HomeIconName, ReactNode> = {
    wallet: <><rect x="3" y="6" width="18" height="15" rx="3" /><path d="M3 9V6a3 3 0 0 1 3-3h12M15 13h6v5h-6a2.5 2.5 0 0 1 0-5Z" /></>,
    check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /></>,
    book: <><path d="M5 3h12a2 2 0 0 1 2 2v16H7a3 3 0 0 1-3-3V5a2 2 0 0 1 1-2Z" /><path d="M7 3v18M10 8h6M10 12h6" /></>,
    layers: <><path d="m12 2 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 17l9 5 9-5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9a7 7 0 0 1 12-2L20 12M4 12l2.5 5a7 7 0 0 0 12-2" /></>,
    receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Z" /><path d="M8 8h8M8 12h8" /></>,
    download: <><path d="M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const dayFormat = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
const projectedFormat = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const projectedMonth = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short" });
const istParts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "numeric", year: "numeric" });

function wholeInr(amount: string) {
  return formatInr(amount).replace(/\.00$/, "");
}

function axisInr(amount: number) {
  return `₹${new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(amount)}`;
}

function projectedDates(nextDueAt: string, count: number) {
  const values = Object.fromEntries(istParts.formatToParts(new Date(nextDueAt)).map((part) => [part.type, Number(part.value)]));
  const year = values.year;
  const month = values.month;
  const day = values.day;
  if (!year || !month || !day) return [];
  return Array.from({ length: count }, (_, offset) => {
    const first = new Date(Date.UTC(year, month - 1 + offset, 1));
    const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(day, lastDay)));
  });
}

const statusLabel: Record<Entry["status"], string> = {
  APPROVED: "Deposited", PENDING: "Pending review", REJECTED: "Rejected", REVERSED: "Reversed",
};

function collectedBy(entry: Entry): string {
  return entry.collectorDistributor
    ? entry.collectorDistributor.name?.trim() || entry.collectorDistributor.phone || "Distributor"
    : "Organization";
}

function CollectionTrend({ trend }: { trend: NonNullable<Summary["monthlyTrend"]> }) {
  const values = trend.map((item) => Number(item.approvedAmount));
  const maxAmount = Math.max(1000, ...values);
  const points = trend.map((item, index) => ({
    x: 34 + index * 67,
    y: 128 - Number(item.approvedAmount) / maxAmount * 94,
    item,
  }));
  const line = points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
  const area = points.length ? `${line} L ${points.at(-1)?.x} 128 L 34 128 Z` : "";
  const hasCollections = values.some((amount) => amount > 0);

  return <section className="home-panel home-trend" aria-labelledby="trend-heading">
    <div className="home-panel__heading"><HomeIcon name="layers" size={21} /><h2 id="trend-heading">Collection Trend</h2></div>
    {trend.length ? <>
      <p className="home-trend__subtitle">Approved collections · last 6 months</p>
      <svg viewBox="0 0 400 169" role="img" aria-label={hasCollections ? "Monthly approved collections for the last six months" : "No approved collections in the last six months"}>
        <defs><linearGradient id="diary-trend-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#a968ed" stopOpacity=".4" /><stop offset="1" stopColor="#a968ed" stopOpacity=".02" /></linearGradient></defs>
        {[34, 81, 128].map((y) => <line key={y} x1="34" x2="377" y1={y} y2={y} stroke="#e9def7" strokeWidth="1" />)}
        <text x="0" y="37">{axisInr(maxAmount)}</text><text x="0" y="84">{axisInr(Math.round(maxAmount / 2))}</text><text x="18" y="132">0</text>
        {area && <path d={area} fill="url(#diary-trend-fill)" />}
        {line && <path d={line} fill="none" stroke="#853bd8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
        {points.map(({ x, y, item }) => <g key={item.month}><circle cx={x} cy={y} r="4.5" fill="#853bd8" stroke="#fff" strokeWidth="2"><title>{item.month}: {wholeInr(item.approvedAmount)} approved</title></circle><text x={x} y="153" textAnchor="middle">{new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(new Date(`${item.month}-01T00:00:00Z`))}</text></g>)}
      </svg>
      {!hasCollections && <p className="home-trend__empty">Collections will appear here after approval.</p>}
    </> : <p className="home-trend__empty">Collection trend will appear when the updated server is running.</p>}
  </section>;
}

export function DashboardHome({ summary, entries, page, totalPages, busy, error, onPageChange, onRefresh, onDownload, profileIncomplete, onEditProfile }: {
  summary: Summary;
  entries: Entry[];
  page: number;
  totalPages: number;
  busy: boolean;
  error: string;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onDownload: () => Promise<void>;
  profileIncomplete: boolean;
  onEditProfile: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [payNoticeOpen, setPayNoticeOpen] = useState(false);
  const payButton = useRef<HTMLButtonElement>(null);
  function closePayNotice() {
    setPayNoticeOpen(false);
    window.setTimeout(() => payButton.current?.focus(), 0);
  }
  useEffect(() => {
    if (!payNoticeOpen) return;
    const closeOnEscape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") closePayNotice(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [payNoticeOpen]);
  async function download() {
    if (downloading) return;
    setDownloading(true); setDownloadError("");
    try { await onDownload(); }
    catch (cause) { setDownloadError(cause instanceof Error ? cause.message : "Could not download the ledger."); }
    finally { setDownloading(false); }
  }
  const isDistributor = summary.account.role === "DISTRIBUTOR";
  const firstName = summary.account.name?.trim().split(/\s+/)[0] || "there";
  const nextCollection = summary.collection;
  const showNextInstallment = !isDistributor && nextCollection !== null && nextCollection.status !== "PENDING_REVIEW";
  const totalMonths = summary.plan.durationMonths;
  const recordedMonths = nextCollection ? Math.max(0, nextCollection.installmentNumber - 1) : 0;
  const remainingMonths = Math.max(0, totalMonths - recordedMonths);
  const progress = totalMonths > 0 ? Math.min(100, Math.round(recordedMonths / totalMonths * 100)) : 0;
  const dates = nextCollection ? projectedDates(nextCollection.nextDueAt, Math.min(3, remainingMonths)) : [];
  const nextDate = nextCollection ? dayFormat.format(new Date(nextCollection.nextDueAt)) : "Not scheduled";

  return <div className="diary-home">
    {profileIncomplete && <button type="button" className="profile-nudge" onClick={onEditProfile}><span className="profile-nudge__icon"><HomeIcon name="book" size={20} /></span><span><strong>Complete your profile</strong><small>Add your details to receive diary emails.</small></span><HomeIcon name="arrow" size={18} /></button>}

    <div className="home-top">
      <section className="welcome-card" aria-label="Diary welcome">
        <div className="welcome-card__copy"><span className="welcome-card__eyebrow">COLLECTION DIARY</span><h2>Hello, {firstName}! <span aria-hidden="true">👋</span></h2><p>Here’s your collection overview</p></div>
        <img src="/collection-guide.png" alt="" className="welcome-card__illustration" />
      </section>
      <section className="home-kpis" aria-label="Diary summary">
        <article className="home-kpi"><span className="home-kpi__icon home-kpi__icon--purple"><HomeIcon name="wallet" /></span><div><span>{isDistributor ? "Approved collections" : "Total collection"}</span><strong>{wholeInr(summary.approvedTotal)}</strong></div></article>
        <article className="home-kpi"><span className="home-kpi__icon home-kpi__icon--green"><HomeIcon name="check" /></span><div><span>Approved entries</span><strong className="is-green">{summary.approvedEntryCount}</strong></div></article>
        <article className="home-kpi"><span className="home-kpi__icon home-kpi__icon--red"><HomeIcon name="receipt" /></span><div><span>Monthly reference</span><strong>{wholeInr(summary.plan.monthlyReferenceAmount)}</strong></div></article>
        <article className="home-kpi"><span className="home-kpi__icon home-kpi__icon--purple"><HomeIcon name="calendar" /></span><div><span>Next collection</span><strong className="home-kpi__date">{isDistributor ? "Customer led" : nextDate}</strong></div></article>
      </section>
    </div>

    <div className="home-body">
      <div className="home-left">
        <section className="home-panel home-progress" aria-labelledby="progress-heading">
          <div className="home-panel__heading"><HomeIcon name="layers" size={24} /><h2 id="progress-heading">Collection Progress</h2></div>
          {isDistributor ? <div className="home-progress__distributor"><strong>{summary.approvedEntryCount}</strong><span>approved customer entries</span><p>{wholeInr(summary.approvedTotal)} collected and approved.</p></div> : <div className="home-progress__body"><div className="home-progress__ring" style={{ "--progress": `${progress}%` } as CSSProperties}><div><strong>{progress}%</strong><span>Recorded</span></div></div><div className="home-progress__metrics"><div><span className="metric-dot metric-dot--green"><HomeIcon name="check" size={16} /></span><span>Recorded months</span><strong className="is-green">{recordedMonths}</strong></div><div><span className="metric-dot metric-dot--purple"><HomeIcon name="clock" size={16} /></span><span>Remaining months</span><strong>{remainingMonths}</strong></div></div></div>}
          {!isDistributor && <p className="home-panel__note">Progress counts approved monthly installments from your diary.</p>}
        </section>

        <section className="home-panel home-upcoming" aria-labelledby="upcoming-heading">
          <div className="home-panel__heading"><HomeIcon name="calendar" size={24} /><h2 id="upcoming-heading">Upcoming Dates</h2></div>
          {dates.length ? <div className="upcoming-list">{dates.map((date, index) => <div className="upcoming-row" key={date.toISOString()}><span className="upcoming-row__date"><strong>{date.getUTCDate()}</strong><small>{projectedMonth.format(date)}</small></span><div><strong>{projectedFormat.format(date)}</strong><span>{index === 0 ? "Next collection date" : "Projected monthly date"}</span></div><span className={`upcoming-row__status ${index === 0 && nextCollection?.status === "MISSED" ? "is-missed" : ""}`}>{index === 0 ? nextCollection?.status === "MISSED" ? "Passed" : nextCollection?.status === "PENDING_REVIEW" ? "In review" : "Upcoming" : "Projected"}</span></div>)}</div> : <div className="home-empty">No collection date is scheduled yet.</div>}
          {dates.length > 1 && <p className="home-panel__note">Later dates are projections based on your next collection date.</p>}
        </section>

        <CollectionTrend trend={summary.monthlyTrend ?? []} />

        <section className="home-panel home-plan" id="plan" aria-labelledby="plan-heading">
          <div className="home-panel__heading"><HomeIcon name="book" size={24} /><h2 id="plan-heading">Monthly Plan</h2></div>
          <div className="home-plan__amount">{wholeInr(summary.plan.monthlyReferenceAmount)} <span>per month</span></div>
          <p>{summary.plan.description}</p>
          <div className="home-plan__detail"><span>Collection period</span><strong>{totalMonths} months</strong></div>
          <p className="home-panel__note">Only approved cash entries count toward your record.</p>
        </section>
      </div>

      <section className="home-panel home-entries" id="entries" aria-labelledby="entries-heading">
        <div className="home-panel__heading home-panel__heading--entries"><div className="home-panel__title"><HomeIcon name="layers" size={24} /><h2 id="entries-heading">{isDistributor ? "Customer Submissions" : "Recent Entries"}</h2></div><div className="home-panel__actions"><button type="button" onClick={() => void download()} disabled={downloading}><HomeIcon name="download" size={16} />{downloading ? "Preparing…" : "Download PDF"}</button><button type="button" onClick={onRefresh} disabled={busy}><HomeIcon name="refresh" size={17} />{busy ? "Refreshing" : "Refresh"}</button></div></div>
        {entries.length || showNextInstallment ? <div className="home-entry-scroll"><table className="home-entry-table"><thead><tr><th>Date</th><th>Amount</th><th>{isDistributor ? "Customer" : "Reference"}</th><th>Collected by</th><th>Status</th></tr></thead><tbody>{showNextInstallment && <tr className="home-entry-table__upcoming"><td data-label="Date">{dayFormat.format(new Date(nextCollection.nextDueAt))}<small className="home-entry-table__inline-ref">Next installment</small><small className="home-entry-table__mobile-collector">Not collected yet</small></td><td data-label="Amount">{wholeInr(summary.plan.monthlyReferenceAmount)}</td><td data-label="Reference" className="home-entry-table__reference">Next installment</td><td data-label="Collected by" className="home-entry-table__collector">—</td><td data-label="Status"><div className="home-entry-table__next-status"><span className={`home-status ${nextCollection.status === "MISSED" ? "home-status--overdue" : "home-status--upcoming"}`}><HomeIcon name="clock" size={15} />{nextCollection.status === "MISSED" ? "Overdue" : "Upcoming"}</span><button type="button" className="home-entry-table__pay" ref={payButton} onClick={() => setPayNoticeOpen(true)}>Pay</button></div></td></tr>}{entries.map((entry) => <tr key={entry.id}><td data-label="Date">{dayFormat.format(new Date(entry.cashReceivedAt))}<small className="home-entry-table__inline-ref">{isDistributor ? entry.customer.name || entry.customer.phone || "Customer" : entry.referenceCode}</small><small className="home-entry-table__mobile-collector">Collected by: {collectedBy(entry)}</small></td><td data-label="Amount">{wholeInr(entry.amount)}</td><td data-label={isDistributor ? "Customer" : "Reference"} className="home-entry-table__reference">{isDistributor ? entry.customer.name || entry.customer.phone || "Customer" : entry.referenceCode}</td><td data-label="Collected by" className="home-entry-table__collector" title={collectedBy(entry)}>{collectedBy(entry)}</td><td data-label="Status"><span className={`home-status home-status--${entry.status.toLowerCase()}`}><HomeIcon name={entry.status === "APPROVED" ? "check" : "clock"} size={15} />{statusLabel[entry.status]}</span></td></tr>)}</tbody></table></div> : <div className="home-empty"><HomeIcon name="receipt" size={30} /><strong>No entries yet</strong><span>Your diary activity will appear here.</span></div>}
        <div className="home-entries__footer"><span>{entries.length} {entries.length === 1 ? "entry" : "entries"} shown · Page {page} of {totalPages || 1}</span><nav className="home-pagination" aria-label="Entry pages"><button type="button" onClick={() => onPageChange(page - 1)} disabled={busy || page <= 1} aria-label="Previous entries">‹</button><span>{page}</span><button type="button" onClick={() => onPageChange(page + 1)} disabled={busy || page >= totalPages} aria-label="Next entries">›</button></nav></div>
        {error && <p className="error-note" role="alert">{error}</p>}
        {downloadError && <p className="error-note" role="alert">{downloadError}</p>}
      </section>
    </div>
    {payNoticeOpen && <div className="pay-notice-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closePayNotice(); }}>
      <section className="pay-notice" role="dialog" aria-modal="true" aria-labelledby="pay-notice-title" aria-describedby="pay-notice-message">
        <button type="button" className="pay-notice__close" aria-label="Close" onClick={closePayNotice} autoFocus>×</button>
        <span className="pay-notice__icon"><HomeIcon name="wallet" size={23} /></span>
        <h2 id="pay-notice-title">Coming soon</h2>
        <p id="pay-notice-message">Feature is coming soon.</p>
        <button type="button" className="pay-notice__action" onClick={closePayNotice}>Okay</button>
      </section>
    </div>}
  </div>;
}
