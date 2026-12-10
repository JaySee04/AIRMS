'use client';

// Admin · User Accounts. One place to manage every non-athlete staff account:
// create a coach (read-only, scoped to one sport) or a medical staffer
// (per-feature permissions, opt-out model), change a coach's sport, tune a
// medical staffer's capabilities, and activate/deactivate any account. Merges
// the former separate "Coaches" and "Staff Permissions" pages (2026-08-01).

import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { api } from '@/lib/api';
import { ISN_SPORTS } from '@/lib/sports';
import SportSelect from '@/components/ui/SportSelect';
import AthleteSearchSelect, { type PickableAthlete } from '@/components/ui/AthleteSearchSelect';
import { passwordRules, validatePassword, PASSWORD_MIN_LENGTH } from '@/lib/passwordPolicy';
import { isnDay } from '@/lib/dates';

/**
 * What each role is, in the words an administrator needs to grant it correctly.
 *
 * Shown live beside the picker rather than as one dense paragraph covering all
 * four. Least privilege only means something if the person granting it can see
 * what they are granting, and on this page the expensive mistake is quiet:
 * `admin` and `medical` sit next to each other in the list, and one of them can
 * create accounts and move the cohort norms.
 */
const ROLE_INFO: Record<Role, { noun: string; can: string[]; cannot: string[] }> = {
  coach: {
    noun: 'Coach',
    can: ['See their own squad’s readiness and rescreen recall', 'Download the team report and their athletes’ screening PDFs'],
    cannot: ['Cannot see any other sport', 'Cannot change anything at all'],
  },
  medical: {
    noun: 'Medical staff',
    can: ['Open any athlete’s clinical record', 'Override a risk band and record a clinical response', 'See each sport’s overview'],
    cannot: ['Cannot upload screenings, change peer groups, manage accounts or change settings'],
  },
  executive: {
    noun: 'Executive',
    can: ['See institution-wide analytics, the activity log and every report'],
    cannot: ['Cannot change anything — no uploads, peer groups, accounts or settings'],
  },
  admin: {
    noun: 'Administrator',
    can: ['Everything medical staff can do', 'Upload screenings and manage peer groups', 'Create, invite and deactivate accounts — including yours', 'Change institution settings'],
    cannot: [],
  },
};

// The STAFF roles an administrator may create from this form. Mirrors
// INVITABLE_ROLES in backend/src/routes/users.js — `athlete` is excluded from
// both, and is invited from the "Athlete logins" card below instead, because an
// athlete account must be bound to a roster row and that binding is picked from
// the roster rather than typed (DESIGN_DECISIONS §88).
type Role = 'coach' | 'medical' | 'admin' | 'executive';

interface StaffUser {
  _id: string;
  id: number;
  name: string;
  email: string;
  role: Role;
  coachSport: string | null;
  isActive: boolean;
  permissions: Record<string, boolean> | null;
  lastLoginAt: string | null;
  // Null on both = an account whose password somebody typed directly (every
  // seeded one). invitedAt set with activatedAt still null = invited and not
  // yet taken up, which is the state an administrator has to act on.
  invitedAt: string | null;
  activatedAt: string | null;
}

/** Has this person been invited and not yet set a password? */
function isPending(u: StaffUser): boolean {
  return Boolean(u.invitedAt) && !u.activatedAt;
}

function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

interface PermissionMeta { keys: string[]; labels: Record<string, string>; }

// A capability is granted unless explicitly set to false (opt-out model).
function granted(perms: Record<string, boolean> | null, key: string): boolean {
  if (!perms) return true;
  return perms[key] !== false;
}

export default function AdminPersonnelPage() {
  const [coaches, setCoaches] = useState<StaffUser[]>([]);
  const [medical, setMedical] = useState<StaffUser[]>([]);
  // Administration and oversight. The endpoint has always accepted these two
  // roles; only the form and the lists did not offer them, so an administrator
  // could not create a colleague or an executive without someone editing the
  // database. They share a section: neither carries per-capability permissions
  // (those are medical-only) and neither is scoped to a sport.
  const [admins, setAdmins] = useState<StaffUser[]>([]);
  const [executives, setExecutives] = useState<StaffUser[]>([]);
  const [meta, setMeta] = useState<PermissionMeta | null>(null);
  const [sportDraft, setSportDraft] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const [role, setRole] = useState<Role>('coach');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Invitation is the default: the alternative means a credential travels over
  // WhatsApp and the administrator knows it for ever. Setting one by hand stays
  // available for a demo account, or for somebody with no working mailbox yet.
  const [byInvite, setByInvite] = useState(true);
  const [invitingId, setInvitingId] = useState<number | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [sport, setSport] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addMsg, setAddMsg] = useState<string | null>(null);

  // ── Athlete logins ────────────────────────────────────────────────────────
  // Separate from the staff form above, and deliberately not another option in
  // its role picker. An athlete account is bound to a ROSTER ROW, and the thing
  // that binds it is the IC number — picked from the roster here, never typed,
  // so it cannot be mistyped into an account that authenticates and then cannot
  // read its own record.
  const [roster, setRoster] = useState<PickableAthlete[]>([]);
  const [inviteAthleteId, setInviteAthleteId] = useState('');
  const [athleteEmail, setAthleteEmail] = useState('');
  // The typed address, held for confirmation before anything is sent. The
  // address is validated by nobody: a typo puts a code that SETS THE PASSWORD on
  // a real athlete's account into a stranger's inbox, and it sits there for the
  // whole 24-hour window. That is the weakness the invite TTL was shortened
  // for (DESIGN_DECISIONS §85) — this is the other half of it.
  const [athleteConfirm, setAthleteConfirm] = useState<{ name: string; ic: string; email: string } | null>(null);
  const [athleteBusy, setAthleteBusy] = useState(false);
  const [athleteError, setAthleteError] = useState<string | null>(null);
  const [athleteMsg, setAthleteMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, coachList, medList, adminList, execList] = await Promise.all([
        api.get<PermissionMeta>('/users/permission-meta'),
        api.get<StaffUser[]>('/users?role=coach'),
        api.get<StaffUser[]>('/users?role=medical'),
        api.get<StaffUser[]>('/users?role=admin'),
        api.get<StaffUser[]>('/users?role=executive'),
      ]);
      setMeta(m);
      setCoaches(coachList);
      setMedical(medList);
      setAdmins(adminList);
      setExecutives(execList);
      setSportDraft(Object.fromEntries(coachList.map((c) => [c.id, c.coachSport ?? ''])));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load personnel');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // The roster, for the athlete picker only. Its own effect and its own failure:
  // it must not take the staff lists down with it, because managing staff does
  // not depend on it.
  useEffect(() => {
    let cancelled = false;
    api.get<PickableAthlete[]>('/athletes/meta/roster')
      .then((rows) => { if (!cancelled) setRoster(rows); })
      .catch(() => { if (!cancelled) setRoster([]); });
    return () => { cancelled = true; };
  }, []);

  const pickedAthlete = roster.find((a) => a.athleteId === inviteAthleteId) || null;

  // Step 1 of 2. Nothing is sent here — this only puts the address in front of
  // the administrator with the athlete's name beside it.
  function reviewAthleteInvite(e: React.FormEvent) {
    e.preventDefault();
    setAthleteError(null); setAthleteMsg(null);
    if (!pickedAthlete) { setAthleteError('Pick an athlete from the roster first.'); return; }
    const addr = athleteEmail.trim().toLowerCase();
    if (!addr) { setAthleteError('An email address is required.'); return; }
    setAthleteConfirm({ name: pickedAthlete.name, ic: pickedAthlete.athleteId, email: addr });
  }

  async function sendAthleteInvite() {
    if (!athleteConfirm) return;
    setAthleteBusy(true); setAthleteError(null); setAthleteMsg(null);
    try {
      const r = await api.post<{ invited?: boolean; inviteError?: string; resent?: boolean }>(
        `/athletes/${athleteConfirm.ic}/invite`, { email: athleteConfirm.email },
      );
      if (r.invited === false) {
        setAthleteError(`The account for ${athleteConfirm.name} exists, but the invitation could not be sent${r.inviteError ? `: ${r.inviteError}` : ''}. Try again.`);
      } else {
        setAthleteMsg(`${r.resent ? 'Re-sent' : 'Sent'} — ${athleteConfirm.name} can activate their account with the code emailed to ${athleteConfirm.email}.`);
        setInviteAthleteId(''); setAthleteEmail('');
      }
      setAthleteConfirm(null);
    } catch (err) {
      setAthleteError(err instanceof Error ? err.message : 'Failed to send the invitation');
      setAthleteConfirm(null);
    } finally {
      setAthleteBusy(false);
    }
  }

  const sportRequired = role === 'coach';
  const canAdd = name.trim() && email.trim() && (byInvite || !validatePassword(password)) && (!sportRequired || sport.trim());

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!byInvite) {
      const pwError = validatePassword(password);
      if (pwError) { setAddError(`Password: ${pwError.toLowerCase()}`); setAddMsg(null); return; }
    }
    setAdding(true); setAddError(null); setAddMsg(null);
    try {
      const created = await api.post<StaffUser & { invited?: boolean; inviteError?: string }>('/users', {
        role, name, email, invite: byInvite,
        ...(byInvite ? {} : { password }),
        ...(role === 'coach' ? { coachSport: sport } : {}),
      });
      const who = `${ROLE_INFO[role].noun} "${name.trim()}"`;
      // The account exists either way; whether the person can be reached is the
      // part worth reporting, because it decides what the administrator does
      // next — nothing, or re-send.
      if (byInvite && created.invited === false) {
        setAddError(`${who} was created, but the invitation could not be sent${created.inviteError ? `: ${created.inviteError}` : ''}. Use "Resend invite" below.`);
      }
      setAddMsg(byInvite
        ? (created.invited === false ? null : `${who} created — an activation code has been emailed to ${email.trim()}.`)
        : `${who} created with the password you set.`);
      setName(''); setEmail(''); setPassword(''); setSport('');
      await load();
    } catch (e) {
      setAddError(e instanceof Error ? e.message : 'Failed to create account');
    } finally {
      setAdding(false);
    }
  }

  async function saveSport(coach: StaffUser) {
    const next = (sportDraft[coach.id] ?? '').trim();
    if (!next || next === coach.coachSport) return;
    setSavingId(coach._id); setError(null);
    try {
      await api.patch(`/users/${coach.id}`, { coachSport: next });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSavingId(null);
    }
  }

  // One definition of "which list is this person in". It was an inline
  // `role === 'coach' ? setCoaches : setMedical` in three places, which silently
  // filed an admin under medical the moment a third role existed.
  const listSetterFor = (role: string) => (
    role === 'coach' ? setCoaches
      : role === 'medical' ? setMedical
        : role === 'admin' ? setAdmins
          : setExecutives
  );

  // Optimistic patch of one user in whichever list they belong to.
  async function patchUser(user: StaffUser, next: Partial<Pick<StaffUser, 'permissions' | 'isActive'>>) {
    const setList = listSetterFor(user.role);
    const prevCoaches = coaches; const prevMedical = medical;
    const prevAdmins = admins; const prevExecutives = executives;
    setList((cur) => cur.map((u) => (u._id === user._id ? { ...u, ...next } : u)));
    setSavingId(user._id); setError(null);
    try {
      const updated = await api.patch<StaffUser>(`/users/${user.id}`, next);
      setList((cur) => cur.map((u) => (u._id === user._id ? { ...u, ...updated } : u)));
    } catch (e) {
      setCoaches(prevCoaches); setMedical(prevMedical);
      setAdmins(prevAdmins); setExecutives(prevExecutives); // rollback
      setError(e instanceof Error ? e.message : 'Failed to update');
    } finally {
      setSavingId(null);
    }
  }

  function togglePermission(user: StaffUser, key: string) {
    const base: Record<string, boolean> = {};
    (meta?.keys ?? []).forEach((k) => { base[k] = granted(user.permissions, k); });
    base[key] = !granted(user.permissions, key);
    patchUser(user, { permissions: base });
  }

  async function resendInvite(u: StaffUser) {
    setInvitingId(u.id);
    setError(null);
    try {
      const updated = await api.post<StaffUser>(`/users/${u.id}/invite`, {});
      const setList = listSetterFor(u.role);
      setList((cur) => cur.map((x) => (x._id === u._id ? { ...x, ...updated } : x)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send the invitation');
    } finally {
      setInvitingId(null);
    }
  }

  // The line under a person's name that says where they are in onboarding.
  //
  // "Never signed in" was the only signal before, and it cannot distinguish
  // somebody who was invited an hour ago from somebody invited three weeks ago
  // who never responded — which are the two cases with completely different
  // answers. An invitation that has been sitting for days is the one thing on
  // this page an administrator has to chase.
  const onboardingLine = (u: StaffUser) => {
    if (isPending(u)) {
      const d = daysSince(u.invitedAt as string);
      return (
        <span style={{ color: 'var(--risk-moderate-ink)' }}>
          Invited {d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`} · not yet activated
        </span>
      );
    }
    if (u.lastLoginAt) return `Last login ${isnDay(u.lastLoginAt)}`;
    return 'Never signed in';
  };

  // Offered only while nobody can get into the account yet.
  //
  // Two signals, and both are needed. `activatedAt` says they set their own
  // password from a code. `lastLoginAt` says they have signed in at all — which
  // covers a seeded account, or one whose password an administrator typed: those
  // carry no activation, so an activation-only rule still offered to "invite"
  // somebody who logs in every day.
  //
  // Either way the mail is false. It says an account has just been created and
  // asks the reader to finish setting it up.
  //
  // It used to render for everyone, labelled "Send invite" for people who had
  // joined weeks earlier. Three things were wrong with that, and the button was
  // the least of them: re-sending overwrote `invitedAt`, so the record claimed
  // somebody was invited AFTER they activated; and the mail it sent says "an
  // account has been created for you ... to finish setting up", which to an
  // existing member reads as a duplicate account or as phishing.
  //
  // Nothing is lost. An activated user who is locked out uses "Forgot password?"
  // on the login page, which sends the mail written for that situation, with the
  // short TTL that suits it.
  const inviteButton = (u: StaffUser) => (u.activatedAt || u.lastLoginAt ? null : (
    <button
      type="button"
      className="btn btn-outline btn-sm"
      disabled={invitingId === u.id || !u.isActive}
      onClick={() => resendInvite(u)}
      title={isPending(u)
        ? 'Send a fresh activation code — the previous one stops working'
        : 'Email an activation code so they can set their own password'}
    >
      {invitingId === u.id ? 'Sending…' : isPending(u) ? 'Resend invite' : 'Send invite'}
    </button>
  ));

  // THE STATUS AND THE CONTROL ARE TWO THINGS (UAT 2026-11-26, DD §169).
  //
  // This was one element: a green "Active" pill that deactivated the account
  // when clicked. Nothing about a status pill says "press me", so in the medical
  // staff row the only thing that LOOKED like a switch was the records-access
  // checkbox. The administrator tester, asked to switch an account off, unticked
  // that instead — the account stayed active and he reported success. Now the
  // pill only reports, and the action is a button that names what it does.
  const accountBadge = (u: StaffUser) => (
    <>
      <span className={u.isActive ? 'badge-low' : 'badge-high'}>
        {u.isActive ? 'Active' : 'Deactivated'}
      </span>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={savingId === u._id}
        onClick={() => patchUser(u, { isActive: !u.isActive })}
      >
        {u.isActive ? 'Deactivate account' : 'Reactivate account'}
      </button>
    </>
  );

  return (
    <DashboardLayout allowedRoles={['admin']} title="User Accounts">
      {error && <div role="alert" className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Add a User</h2>
          <span className="card-sub">
            Pick the role first — what it can reach is listed beneath it. Inviting the person is the
            recommended path: they set the only password the account ever has. A password you set yourself
            must meet the SPIRiT policy ({PASSWORD_MIN_LENGTH}+ characters, upper and lower case, a number, a symbol).
          </span>
        </div></div>
        {addError && <div role="alert" className="alert alert-error">{addError}</div>}
        {addMsg && <div role="status" className="alert alert-success">{addMsg}</div>}
        <form onSubmit={addAccount}>
          <div className="form-row-2">
            <div className="form-group">
              <label>Role <span style={{ color: 'var(--risk-high)' }}>*</span></label>
              <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                <option value="coach">Coach — read-only, one sport</option>
                <option value="medical">Medical staff — clinical access</option>
                <option value="executive">Executive — read-only oversight</option>
                <option value="admin">Administrator — full access, including this page</option>
              </select>
              <div className={`role-note${role === 'admin' ? ' role-note--strong' : ''}`}>
                <ul>
                  {ROLE_INFO[role].can.map((c) => <li key={c} className="role-can">{c}</li>)}
                  {ROLE_INFO[role].cannot.map((c) => <li key={c} className="role-cannot">{c}</li>)}
                </ul>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="new-user-name">Name <span style={{ color: 'var(--risk-high)' }}>*</span></label>
              <input id="new-user-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
            </div>
          </div>
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="new-user-email">Email <span style={{ color: 'var(--risk-high)' }}>*</span></label>
              <input id="new-user-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@isn.gov.my" autoComplete="off" />
            </div>
            {sportRequired ? (
              <div className="form-group">
                <label>Assigned sport <span style={{ color: 'var(--risk-high)' }}>*</span></label>
                <SportSelect sports={ISN_SPORTS} value={sport} onChange={setSport} placeholder="Search the ISN sports…" />
              </div>
            ) : role === 'medical' ? (
              <div className="form-group">
                <label>Access</label>
                <input aria-label="Access level for the selected role" value="Full clinical access (tune below after creating)" disabled />
              </div>
            ) : null}
          </div>
          <div className="form-group">
            <label>How they get access</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label className="radio-option">
                <input type="radio" name="access-method" checked={byInvite} onChange={() => setByInvite(true)} />
                <span>Email them an activation code <strong>(recommended)</strong></span>
              </label>
              <label className="radio-option">
                <input type="radio" name="access-method" checked={!byInvite} onChange={() => setByInvite(false)} />
                <span>Set a password myself</span>
              </label>
              <p className="card-sub" style={{ margin: 0 }}>
                {byInvite
                  ? 'They choose their own password from the code. Nobody here ever knows it, and the code expires in 24 hours — if it lapses they can use “Forgot password?” themselves, without asking you.'
                  : 'You will have to pass this password to them somehow, and you will know it afterwards. Use only for a demo account or somebody with no working mailbox.'}
              </p>
            </div>
          </div>
          <div className="form-group" style={{ display: byInvite ? 'none' : undefined }}>
            <label htmlFor="new-user-password">Password <span style={{ color: 'var(--risk-high)' }}>*</span></label>
            <div className="password-input-wrap" style={{ maxWidth: 420 }}>
              <input
                id="new-user-password"
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
                autoComplete="new-password"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                aria-pressed={showPw}
              >
                {showPw ? 'Hide' : 'Show'}
              </button>
            </div>
            {password.length > 0 && (
              <ul className="password-rules">
                {passwordRules.map((rule) => {
                  const pass = rule.test(password);
                  return (
                    <li key={rule.id} className={pass ? 'password-rule--pass' : 'password-rule--fail'}>
                      <span aria-hidden>{pass ? '✓' : '○'}</span> {rule.label}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <button type="submit" className="btn btn-gold" disabled={adding || !canAdd}>
            {adding ? 'Creating…' : `Create ${ROLE_INFO[role].noun.toLowerCase()}`}
          </button>
        </form>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Athlete logins</h2>
          <span className="card-sub">
            An athlete on the roster has no login until they are invited here. Pick them from the roster
            so the account is bound to their record — an athlete invited by hand-typed IC gets a sign-in
            that works and a dashboard that shows nothing.
          </span>
        </div></div>
        {athleteError && <div role="alert" className="alert alert-error">{athleteError}</div>}
        {athleteMsg && <div role="status" className="alert alert-success">{athleteMsg}</div>}

        {athleteConfirm ? (
          // Echo-back confirm. The address was typed a moment ago and is about
          // to receive a code that sets the password on a named athlete's
          // account; this is the last point at which a typo is free to fix.
          <div className="role-note role-note--strong">
            <p style={{ margin: '0 0 10px' }}>
              Send an activation code for <strong>{athleteConfirm.name}</strong> (IC {athleteConfirm.ic}) to:
            </p>
            <p style={{ margin: '0 0 10px', fontSize: 'var(--fs-lg)' }}><strong>{athleteConfirm.email}</strong></p>
            <p className="card-sub" style={{ margin: '0 0 12px' }}>
              Check the address. Whoever receives this code can set the password on {athleteConfirm.name}’s
              account, and it stays valid for 24 hours.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-gold" onClick={sendAthleteInvite} disabled={athleteBusy}>
                {athleteBusy ? 'Sending…' : 'Send invitation'}
              </button>
              <button type="button" className="btn" onClick={() => setAthleteConfirm(null)} disabled={athleteBusy}>
                Change the address
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={reviewAthleteInvite}>
            <div className="form-row-2">
              <div className="form-group">
                <label>Athlete <span style={{ color: 'var(--risk-high)' }}>*</span></label>
                <AthleteSearchSelect
                  athletes={roster}
                  onSelect={setInviteAthleteId}
                  placeholder="Search the roster by name or IC…"
                  ariaLabel="Athlete to invite"
                />
                {pickedAthlete && (
                  <p className="card-sub" style={{ margin: '6px 0 0' }}>
                    IC {pickedAthlete.athleteId}{pickedAthlete.sport ? ` · ${pickedAthlete.sport}` : ''}
                  </p>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="athlete-invite-email">Email <span style={{ color: 'var(--risk-high)' }}>*</span></label>
                <input
                  id="athlete-invite-email"
                  type="email"
                  value={athleteEmail}
                  onChange={(e) => setAthleteEmail(e.target.value)}
                  placeholder="their.name@example.com"
                  autoComplete="off"
                />
                <p className="card-sub" style={{ margin: '6px 0 0' }}>
                  Not held on the roster — SPIRiT stores no athlete email until one is given here.
                </p>
              </div>
            </div>
            <button type="submit" className="btn btn-gold" disabled={!inviteAthleteId || !athleteEmail.trim()}>
              Review invitation
            </button>
          </form>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Coaches</h2>
          <span className="card-sub">{coaches.length} coach{coaches.length === 1 ? '' : 'es'} · read-only, one sport each</span>
        </div></div>
        {loading ? (
          <p className="text-muted">Loading…</p>
        ) : coaches.length === 0 ? (
          <div className="empty-state">No coaches yet. Add one above.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Coach</th>
                  <th>Assigned sport</th>
                  <th style={{ textAlign: 'center' }}>Account</th>
                </tr>
              </thead>
              <tbody>
                {coaches.map((c) => (
                  <tr key={c._id} style={{ opacity: c.isActive ? 1 : 0.55 }}>
                    <td>
                      <strong>{c.name}</strong>
                      <div className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>{c.email}</div>
                      <div className="text-muted" style={{ fontSize: 'var(--fs-xs)' }}>
                        {onboardingLine(c)}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ minWidth: 200 }}>
                          <SportSelect
                            sports={ISN_SPORTS}
                            value={sportDraft[c.id] ?? ''}
                            onChange={(s) => setSportDraft((p) => ({ ...p, [c.id]: s }))}
                            ariaLabel={`Assigned sport for ${c.name}`}
                          />
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => saveSport(c)}
                          disabled={savingId === c._id || !(sportDraft[c.id] ?? '').trim() || (sportDraft[c.id] ?? '').trim() === c.coachSport}
                        >
                          Save
                        </button>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                        {accountBadge(c)}
                        {inviteButton(c)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header"><div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Medical staff</h2>
          <span className="card-sub">
            {medical.length} staff · every capability is on by default — uncheck to revoke a feature, or deactivate the account to block sign-in.
          </span>
        </div></div>
        {loading ? (
          <p className="text-muted">Loading…</p>
        ) : medical.length === 0 ? (
          <div className="empty-state">No medical staff accounts yet. Add one above.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Staff</th>
                  {meta?.keys.map((k) => (
                    <th key={k} style={{ textAlign: 'center', fontSize: 'var(--fs-sm)' }}>{meta.labels[k]}</th>
                  ))}
                  <th style={{ textAlign: 'center' }}>Account</th>
                </tr>
              </thead>
              <tbody>
                {medical.map((u) => (
                  <tr key={u._id} style={{ opacity: u.isActive ? 1 : 0.55 }}>
                    <td>
                      <strong>{u.name}</strong>
                      <div className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>{u.email}</div>
                      <div className="text-muted" style={{ fontSize: 'var(--fs-xs)' }}>
                        {onboardingLine(u)}
                      </div>
                    </td>
                    {meta?.keys.map((k) => (
                      <td key={k} style={{ textAlign: 'center' }}>
                        {/* A bare 18px checkbox is under the 24px touch target, and in a
                            matrix the column header is the visible label — so the target
                            is a padded wrapper that forwards the click, rather than
                            visible text that would wreck the grid. */}
                        <label className="matrix-check">
                          <input
                            type="checkbox"
                            checked={granted(u.permissions, k)}
                            disabled={savingId === u._id || !u.isActive}
                            onChange={() => togglePermission(u, k)}
                            aria-label={`${meta.labels[k]} for ${u.name}`}
                          />
                        </label>
                      </td>
                    ))}
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                        {accountBadge(u)}
                        {inviteButton(u)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Administration & oversight */}
      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header"><div>
          <h2 className="card-title" style={{ marginBottom: 0 }}>Administration &amp; oversight</h2>
          <span className="card-sub">
            {admins.length} administrator{admins.length === 1 ? '' : 's'} and {executives.length} executive
            {executives.length === 1 ? '' : 's'} · no per-capability switches here — an administrator can do
            everything, an executive can read and write nothing.
          </span>
        </div></div>
        {admins.length + executives.length === 0 ? (
          <p className="text-muted">No accounts yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Role</th>
                  <th style={{ textAlign: 'center' }}>Account</th>
                </tr>
              </thead>
              <tbody>
                {[...admins, ...executives].map((u) => (
                  <tr key={u._id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{u.name}</div>
                      <div className="text-muted" style={{ fontSize: 'var(--fs-sm)' }}>{u.email}</div>
                      <div className="text-muted" style={{ fontSize: 'var(--fs-xs)' }}>{onboardingLine(u)}</div>
                    </td>
                    <td>
                      <span className={u.role === 'admin' ? 'badge-high' : 'badge-low'}>
                        {u.role === 'admin' ? 'Administrator' : 'Executive'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
                        {accountBadge(u)}
                        {inviteButton(u)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </DashboardLayout>
  );
}
