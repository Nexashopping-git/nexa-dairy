import { useEffect, useRef, useState } from "react";
import type { Entry, Summary } from "./api";
import { DashboardHome } from "./DashboardHome";

type IconName = "home" | "list" | "calendar" | "user" | "logout" | "book";

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    home: <path d="m3 9 9-7 9 7v11a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z" />,
    list: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" strokeWidth="3" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    logout: <><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M15 8l4 4-4 4M9 12h10" /></>,
    book: <><path d="M5 3h12a2 2 0 0 1 2 2v16H7a3 3 0 0 1-3-3V5a2 2 0 0 1 1-2Z" /><path d="M7 3v18M10 8h6M10 12h6" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function DiaryIllustration() {
  return <svg className="sidebar-illustration" viewBox="0 0 240 188" role="img" aria-label="Illustration of a diary and coins">
    <defs>
      <linearGradient id="diary-cover" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#ae83fb" /><stop offset="1" stopColor="#6731c9" /></linearGradient>
      <linearGradient id="diary-coin" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#ffe8aa" /><stop offset="1" stopColor="#f5aa42" /></linearGradient>
      <filter id="diary-shadow"><feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#4f22a4" floodOpacity=".2" /></filter>
    </defs>
    <ellipse cx="117" cy="167" rx="99" ry="14" fill="#d9c5fa" opacity=".7" />
    <g filter="url(#diary-shadow)" transform="rotate(-9 104 98)">
      <rect x="47" y="29" width="112" height="132" rx="16" fill="#e5d7ff" />
      <rect x="54" y="24" width="112" height="132" rx="16" fill="url(#diary-cover)" />
      <path d="M76 52h66M76 67h45" stroke="#dcc8ff" strokeWidth="7" strokeLinecap="round" opacity=".8" />
      <rect x="76" y="89" width="54" height="45" rx="9" fill="#f4ebff" opacity=".94" />
      <path d="m88 111 9 9 20-22" fill="none" stroke="#743bd8" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 47h-14M60 73H46M60 99H46M60 125H46" stroke="#eee5ff" strokeWidth="7" strokeLinecap="round" />
    </g>
    <g fill="url(#diary-coin)" stroke="#df9735" strokeWidth="2"><ellipse cx="181" cy="142" rx="30" ry="10" /><path d="M151 123v19c0 6 13 11 30 11s30-5 30-11v-19" /><ellipse cx="181" cy="123" rx="30" ry="10" /><path d="M158 108v15c0 6 10 10 23 10s23-4 23-10v-15" /><ellipse cx="181" cy="108" rx="23" ry="8" /></g>
    <text x="174" y="116" fill="#925520" fontSize="19" fontWeight="800" textAnchor="middle">₹</text>
  </svg>;
}

export function Dashboard({ summary, entries, page, totalPages, busy, error, onPageChange, onRefresh, onDownload, onEditProfile, onSignOut, profileIncomplete }: {
  summary: Summary;
  entries: Entry[];
  page: number;
  totalPages: number;
  busy: boolean;
  error: string;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onDownload: () => Promise<void>;
  onEditProfile: () => void;
  onSignOut: () => void;
  profileIncomplete: boolean;
}) {
  const [active, setActive] = useState("overview");
  const [avatarOpen, setAvatarOpen] = useState(false);
  const avatarMenu = useRef<HTMLDivElement>(null);
  const displayName = summary.account.name?.trim() || "there";
  const firstName = displayName.split(/\s+/)[0] ?? "there";

  useEffect(() => {
    if (!avatarOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!avatarMenu.current?.contains(event.target as Node)) setAvatarOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setAvatarOpen(false); };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [avatarOpen]);

  function navLink(id: string, label: string, icon: IconName, mobile = false) {
    return <a href={`#${id}`} className={`${mobile ? "mobile-nav__item" : "sidebar-nav__item"}${active === id ? " is-active" : ""}`} onClick={() => setActive(id)}><Icon name={icon} size={mobile ? 18 : 19} /><span>{label}</span></a>;
  }

  return <div className="dashboard-shell">
    <aside className="dashboard-sidebar">
      <a className="dashboard-brand" href="#overview" onClick={() => setActive("overview")}><img className="dashboard-brand__mark" src="/nexa-diary-mark.svg" alt="" /><span>NexaShopping<small>Diary</small></span></a>
      <nav className="sidebar-nav" aria-label="Diary sections">
        {navLink("overview", "Overview", "home")}
        {navLink("entries", "Entry history", "list")}
        {navLink("plan", "Collection plan", "calendar")}
        <button type="button" className="sidebar-nav__item" onClick={onEditProfile}><Icon name="user" size={19} /><span>My profile</span></button>
      </nav>
      <div className="sidebar-art"><DiaryIllustration /><strong>Every entry, in one place.</strong><p>Follow your approved cash record month by month.</p></div>
      <button type="button" className="sidebar-signout" onClick={onSignOut}><Icon name="logout" size={19} /> Sign out</button>
    </aside>

    <main className="dashboard-main" id="overview">
      <header className="dashboard-header">
        <a className="dashboard-header__brand" href="#overview" onClick={() => setActive("overview")} aria-label="NexaShopping Diary home"><img src="/nexa-diary-mark.svg" alt="" /><span>NexaShopping <strong>Diary</strong></span></a>
        <div className="dashboard-header__actions" ref={avatarMenu}>
          <button type="button" className="avatar-button" onClick={() => setAvatarOpen((open) => !open)} aria-label="Account options" aria-expanded={avatarOpen} aria-controls="dashboard-avatar-menu">{firstName.charAt(0).toUpperCase()}</button>
          {avatarOpen && <div className="dashboard-avatar-menu" id="dashboard-avatar-menu">
            <button type="button" onClick={() => { setAvatarOpen(false); onEditProfile(); }}><Icon name="user" size={17} /> My profile</button>
            <button type="button" className="dashboard-avatar-menu__logout" onClick={() => { setAvatarOpen(false); onSignOut(); }}><Icon name="logout" size={17} /> Sign out</button>
          </div>}
        </div>
      </header>
      <DashboardHome summary={summary} entries={entries} page={page} totalPages={totalPages} busy={busy} error={error} onPageChange={onPageChange} onRefresh={onRefresh} onDownload={onDownload} onEditProfile={onEditProfile} profileIncomplete={profileIncomplete} />
    </main>

    <nav className="mobile-nav" aria-label="Diary navigation">{navLink("overview", "Home", "home", true)}{navLink("entries", "Entries", "list", true)}{navLink("plan", "Plan", "calendar", true)}<button type="button" className="mobile-nav__item" onClick={onEditProfile}><Icon name="user" size={18} /><span>Profile</span></button></nav>
  </div>;
}
