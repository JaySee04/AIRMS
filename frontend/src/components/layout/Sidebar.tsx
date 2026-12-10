'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import { SessionUser, PermissionKey, Role, hasPermission } from '@/lib/auth';
import { SECTION_HOME_EVENT } from '@/lib/urlParam';

interface NavItem { href: string; label: string; icon: React.ReactNode; perm?: PermissionKey; }

const IconHome = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/>
  </svg>
);
const IconUpload = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16,16 12,12 8,16"/><line x1="12" y1="12" x2="12" y2="21"/>
    <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>
  </svg>
);
const IconBarChart = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>
  </svg>
);
const IconFileText = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
    <polyline points="14,2 14,8 20,8"/>
    <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
  </svg>
);
const IconUsers = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);
const IconTrend = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="23,6 13.5,15.5 8.5,10.5 1,18"/><polyline points="17,6 23,6 23,12"/>
  </svg>
);
const IconSettings = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>
);
const IconPulse = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
  </svg>
);

// THE NAVIGATION VOCABULARY, and it is the same vocabulary the topbar title and
// the user manual use (2026-09-13, DESIGN_DECISIONS §87).
//
// Three rules, applied after an audit of all 20 authenticated pages found each
// one broken somewhere:
//
//   1. EVERY ENTRY IS A NOUN PHRASE. "Data Uploading" was the only gerund among
//      fourteen labels, and it also named a mechanism rather than a subject —
//      the page imports HoloMotion screening reports, which is what it now says.
//   2. ONE CONCEPT, ONE NAME. Report downloading was "PDF Reports" for admin and
//      executive and "Reports" for coach. Same feature, and "PDF" is a file
//      format, not a subject. This is §33's band-vocabulary rule applied to
//      navigation.
//   3. A LABEL NAMES ITS OWN AUDIENCE'S VIEW. `/medical/dashboard` was "Athlete
//      Dashboard" — the athlete's own page is "My Results", so the clinician's
//      worklist and roster pane was named after somebody else's screen.
//
// Rule 3's first fix was "Clinical Dashboard", which broke rule 2: this role is
// "Medical Staff" in the topbar, in Chapter 4's actor column and in the role
// enum, and the user manual already had a "Athlete Records" section. A third
// word for one role is the defect, not the cure. "Athlete Records" it is.
//
// NOT renamed, deliberately: "Athlete Dashboard & Overall Risk Indicator" is
// MODULE 1's name in the FDD and Chapter 4, and modules are not renamed here
// (CLAUDE.md). Only the page label changed; the module keeps its name.
// RENAMED TO PLAINER WORDS after the UAT (2026-12-10, §171, JC): Overview,
// Screening Progress, Peer Groups, User Accounts, Upload Screenings, Athlete
// Records, Sport Overview, My Squad, My Results, My History. The three rules
// above still hold; only the words changed. The FOUR MODULE NAMES did not.
const NAV: Record<Role, NavItem[]> = {
  athlete: [
    { href: '/athlete/dashboard',     label: 'My Results',          icon: <IconHome /> },
    { href: '/athlete/history',       label: 'My History',          icon: <IconFileText /> },
    { href: '/athlete/squad',         label: 'My Squad',            icon: <IconUsers /> },
  ],
  // Medical — the two CLINICAL surfaces and nothing else (§123, 2026-10-05).
  //
  // "Peer Groups" and "Upload Screenings" were here and are gone: the norms are
  // institution-governed (Module 4's owner has always been `admin` in the
  // module table) and the import is an administrative act with a token cost and
  // an audit trail. What is left is the pair a clinician actually works in —
  // one athlete at a time, and one squad at a time.
  //
  // "Sport Overview" and admin's "Overview" are deliberately NOT
  // the same label, because they are not the same feature: analytics is the
  // institution with optional filters, this is one sport read clinically —
  // which body parts, which indicators, who to see. Rule 2 forbids two names
  // for one feature, not two names for two.
  medical: [
    { href: '/medical/dashboard',         label: 'Athlete Records',     icon: <IconHome />,  perm: 'viewRecords' },
    { href: '/medical/sport-assessment',  label: 'Sport Overview',      icon: <IconUsers /> },
  ],
  admin: [
    { href: '/admin/dashboard',   label: 'Overview',            icon: <IconBarChart /> },
    { href: '/admin/activity',    label: 'Screening Progress',  icon: <IconTrend /> },
    { href: '/admin/reports',     label: 'Reports',             icon: <IconFileText /> },
    { href: '/admin/thresholds',  label: 'Peer Groups',         icon: <IconPulse /> },
    { href: '/admin/personnel',   label: 'User Accounts',       icon: <IconUsers /> },
    { href: '/admin/data-upload', label: 'Upload Screenings',      icon: <IconUpload /> },
    { href: '/admin/audit',       label: 'Activity Log',        icon: <IconFileText /> },
    // Settings was reachable only from a button on the Peer Groups page, which
    // put the escalation rules, the rescreen interval and the scheduled-mail
    // controls (including Send now) two clicks deep behind a page about
    // something else. Every other admin surface is one click from here.
    { href: '/admin/settings',    label: 'Settings',            icon: <IconSettings /> },
  ],
  // Coach role (first-class 4th role) — read-only squad readiness for the assigned sport.
  coach: [
    { href: '/coach/dashboard', label: 'My Squad',            icon: <IconPulse /> },
    { href: '/coach/reports',   label: 'Reports',             icon: <IconFileText /> },
  ],
  // Executive — read-only oversight. The admin's two analytics surfaces and the
  // reports, and nothing that writes: no Peer Groups, no User Accounts, no
  // Upload Screenings. The absence of those three entries IS the role.
  executive: [
    { href: '/admin/dashboard', label: 'Overview',            icon: <IconBarChart /> },
    { href: '/admin/activity',  label: 'Screening Progress',  icon: <IconTrend /> },
    { href: '/admin/reports',   label: 'Reports',             icon: <IconFileText /> },
    // Reading the activity log is oversight, not administration — it is the
    // one thing this role exists for.
    { href: '/admin/audit',     label: 'Activity Log',        icon: <IconFileText /> },
  ],
};

export default function Sidebar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  // Hide medical items the admin has revoked. perm-less items always show.
  const items = NAV[user.role].filter((item) => !item.perm || hasPermission(user, item.perm));

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        {/* Above the fold on every authenticated page and usually the largest
            element painted, so it is preloaded rather than lazy-loaded — Next
            warns about exactly this on each route otherwise. */}
        <Image src="/images/spirit-mark.png" alt="" width={52} height={52} quality={100} priority />
        <div>
          <div className="sidebar-brand-title">SPIRiT</div>
          <div className="sidebar-brand-sub">INSTITUT SUKAN NEGARA</div>
        </div>
      </div>
      <nav className="sidebar-nav">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`sidebar-link${pathname === item.href ? ' active' : ''}`}
            aria-current={pathname === item.href ? 'page' : undefined}
            // THE LINK TO THE PAGE YOU ARE ON TAKES YOU TO ITS START (§163).
            // A Next <Link> to the same pathname does not remount the page, so
            // with a record open the address changed to the worklist while the
            // record stayed on screen — measured. The page is told instead, and
            // it clears its own drill-down and writes its own address.
            onClick={(e) => {
              if (pathname !== item.href) return;
              e.preventDefault();
              window.dispatchEvent(new Event(SECTION_HOME_EVENT));
              window.scrollTo({ top: 0 });
            }}
          >
            <span className="sidebar-icon">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
