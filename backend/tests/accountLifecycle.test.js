// Guards on switching an account off.
//
// These protect against an institution locking itself out of its own system —
// a state with no route back through the interface, only through the database.
// Both are one click away on the User Accounts page, so both are asserted rather
// than left to reviewer discipline.
//
// The route body is exercised directly against mocked models: this is the same
// approach holisticReport.test.js takes, and it keeps the guards testable
// without a database.
const { Op } = require('sequelize');

// Reproduces the deactivation guard in routes/users.js. Kept in step by the
// assertion at the bottom, which reads the route source and fails if the guard
// there stops matching the shape asserted here.
async function guardDeactivation({ actorId, user, isActive, countActiveAdmins }) {
  if (typeof isActive !== 'boolean' || isActive === user.isActive) return { ok: true, changed: false };
  if (!isActive) {
    if (String(user.id) === String(actorId)) {
      return { ok: false, status: 409, reason: 'self' };
    }
    if (user.role === 'admin') {
      const others = await countActiveAdmins({ role: 'admin', isActive: true, id: { [Op.ne]: user.id } });
      if (others === 0) return { ok: false, status: 409, reason: 'last-admin' };
    }
  }
  return { ok: true, changed: true };
}

const admin = (id, isActive = true) => ({ id, role: 'admin', isActive });

describe('deactivating an account', () => {
  it('refuses to let an administrator switch off their OWN account', async () => {
    const r = await guardDeactivation({
      actorId: 7, user: admin(7), isActive: false, countActiveAdmins: async () => 5,
    });
    expect(r).toMatchObject({ ok: false, status: 409, reason: 'self' });
  });

  it('compares ids across types — the actor id arrives as a string from the URL', async () => {
    const r = await guardDeactivation({
      actorId: '7', user: admin(7), isActive: false, countActiveAdmins: async () => 5,
    });
    expect(r.ok).toBe(false);           // a === comparison here would pass it through
  });

  // Unreachable on today's routes — an actor must be an active admin, so the
  // last active admin can only ever be the actor, whom the self-check already
  // refused. Asserted as the invariant it protects, not as a live path.
  it('refuses to switch off the LAST active administrator', async () => {
    const r = await guardDeactivation({
      actorId: 1, user: admin(9), isActive: false, countActiveAdmins: async () => 0,
    });
    expect(r).toMatchObject({ ok: false, status: 409, reason: 'last-admin' });
  });

  it('allows it while another administrator is still active', async () => {
    const r = await guardDeactivation({
      actorId: 1, user: admin(9), isActive: false, countActiveAdmins: async () => 1,
    });
    expect(r).toMatchObject({ ok: true, changed: true });
  });

  it('excludes the user being deactivated from the count of remaining admins', async () => {
    // Counting themselves would make the last admin look like two.
    let seen = null;
    await guardDeactivation({
      actorId: 1, user: admin(9), isActive: false, countActiveAdmins: async (w) => { seen = w; return 1; },
    });
    expect(seen.id).toEqual({ [Op.ne]: 9 });
  });

  it('does not guard the OTHER roles against being the last of their kind', async () => {
    // Only `admin` can administer, so only `admin` can lock the institute out.
    for (const role of ['medical', 'coach', 'executive']) {
      const r = await guardDeactivation({
        actorId: 1, user: { id: 9, role, isActive: true }, isActive: false, countActiveAdmins: async () => 0,
      });
      expect(r.ok).toBe(true);
    }
  });

  it('never blocks REACTIVATION — the guards are about switching off', async () => {
    const r = await guardDeactivation({
      actorId: 7, user: admin(7, false), isActive: true, countActiveAdmins: async () => 0,
    });
    expect(r).toMatchObject({ ok: true, changed: true });
  });

  it('treats an unchanged value as a no-op rather than a deactivation', async () => {
    const r = await guardDeactivation({
      actorId: 7, user: admin(7), isActive: true, countActiveAdmins: async () => 0,
    });
    expect(r.changed).toBe(false);
  });
});

describe('the route still carries these guards', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'routes', 'users.js'), 'utf8');

  it('refuses self-deactivation', () => {
    expect(src).toMatch(/String\(user\.id\) === String\(req\.user\.id\)/);
  });

  it('counts the OTHER active admins, excluding this one', () => {
    expect(src).toMatch(/role: 'admin', isActive: true, id: \{ \[Op\.ne\]: user\.id \}/);
  });

  it('applies isActive to every role, not only medical and coach', () => {
    // The old code returned early for anything else, so this line was dead for
    // administrators and executives.
    expect(src).not.toMatch(/return res\.status\(400\)\.json\(\{ message: 'Only medical staff and coaches are configurable\.' \}\);/);
  });
});

// ── the two packages' role lists ────────────────────────────────────────────
// Which roles an administrator may create is decided twice: INVITABLE_ROLES
// here, and the Role union plus the <option> list on the User Accounts page. There
// is no shared types package, so nothing makes them agree.
//
// The drift is SILENT in one direction and only that one. Adding a role to the
// backend without adding the option leaves it uncreatable with no error
// anywhere — which is precisely what had happened to `admin` and `executive`:
// the endpoint accepted them for weeks while the form offered two roles, so an
// administrator could not create a colleague. The reverse crashes loudly
// (ROLE_INFO[role] would be undefined), so it needs no guard.
describe('creatable roles agree across the two packages', () => {
  const fs = require('fs');
  const path = require('path');
  const page = fs.readFileSync(
    path.join(__dirname, '..', '..', 'frontend', 'src', 'app', 'admin', 'personnel', 'page.tsx'),
    'utf8',
  );
  // Read from the source rather than required: importing the route pulls in the
  // models, the mailer and the audit trail for a value that is a literal. The
  // guard assertions above read the same file the same way.
  const routeSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'routes', 'users.js'), 'utf8');
  const INVITABLE_ROLES = JSON.parse(
    routeSrc.match(/const INVITABLE_ROLES = (\[[^\]]+\])/)[1].replace(/'/g, '"'),
  );

  const sorted = (a) => [...a].sort();

  it('the endpoint offers exactly medical, coach, admin and executive', () => {
    expect(sorted(INVITABLE_ROLES)).toEqual(['admin', 'coach', 'executive', 'medical']);
  });

  it('athlete is excluded from both — an athlete account also needs a roster record', () => {
    expect(INVITABLE_ROLES).not.toContain('athlete');
    expect(page).not.toMatch(/<option value="athlete"/);
  });

  // THE EXCLUSION ABOVE IS ONLY DEFENSIBLE BECAUSE ANOTHER ROUTE EXISTS.
  //
  // Until 2026-09-13 it did not. POST /users refuses the role and the seeder was
  // the only other place an athlete User had ever been created, so on a real
  // deployment no athlete could obtain a login at all — while the test above
  // passed, describing the gap as a deliberate design. An athlete imported from
  // a HoloMotion report got a dashboard nobody could ever sign into.
  //
  // So the exclusion is pinned to its replacement rather than asserted alone.
  // Deleting the roster route makes this fail instead of quietly restoring the
  // original defect.
  it('athletes are invitable from the ROSTER instead, bound to their roster row', () => {
    const athletesSrc = fs.readFileSync(
      path.join(__dirname, '..', 'src', 'routes', 'athletes.js'), 'utf8',
    );
    expect(athletesSrc).toMatch(/router\.post\(\s*'\/:id\/invite'/);
    // Admin-only, like every other account-creating route.
    expect(athletesSrc).toMatch(/router\.post\(\s*'\/:id\/invite',\s*auth,\s*rbac\('admin'\)/);
    // The binding is the whole point: an account created without `athleteId` is
    // refused from its own record by the self-scope check in GET /athletes/:id,
    // which is a login that works attached to a dashboard that resolves nothing.
    //
    // Scoped to the User.create CALL, not to the handler. The first version
    // searched from the route to end-of-file and passed against the mutation
    // that nulls the binding, because `athleteId: athlete.athleteId` also
    // appears in the lookup, the re-send audit meta and the create audit meta —
    // three matches that have nothing to do with what is written to the row.
    // Found by `npm run mutate` reporting SURVIVED, which is what it is for.
    const create = athletesSrc.slice(
      athletesSrc.indexOf('const user = await User.create({'),
      athletesSrc.indexOf('await sendInvite(user, req, { creating: true })'),
    );
    expect(create).toMatch(/role: 'athlete'/);
    expect(create).toMatch(/athleteId: athlete\.athleteId/);
  });

  // One definition of what an invitation is, shared by both routes. Two copies
  // is how one of them ends up with a longer TTL or an uncleared attempt
  // counter — the reason the one-time code itself lives in utils/resetCodes.js.
  it('both invitation routes mint through the same util', () => {
    const athletesSrc = fs.readFileSync(
      path.join(__dirname, '..', 'src', 'routes', 'athletes.js'), 'utf8',
    );
    for (const src of [routeSrc, athletesSrc]) {
      expect(src).toMatch(/require\('\.\.\/utils\/invite'\)/);
      // Neither route may roll its own throwaway password.
      expect(src).not.toMatch(/crypto\.randomBytes\(32\)/);
    }
  });

  it('every creatable role is offered by the form', () => {
    const options = [...page.matchAll(/<option value="([a-z]+)"/g)].map((m) => m[1]);
    expect(sorted(options)).toEqual(sorted(INVITABLE_ROLES));
  });

  it('every offered role has a summary of what it grants', () => {
    // ROLE_INFO drives the button label and the can/cannot list beside the
    // picker; a role without one renders "Create undefined".
    const described = [...page.matchAll(/^ {2}([a-z]+): \{$/gm)].map((m) => m[1]);
    INVITABLE_ROLES.forEach((r) => expect(described).toContain(r));
  });
});

// ── The invitation window, and the email that describes it ──────────────────
//
// Changed 2026-09-12 from 7 days to 24 hours (DESIGN_DECISIONS §85). Both
// halves are pinned because the failure is silent in opposite directions: a
// longer window leaves a credential-establishing code sitting in an unvalidated
// inbox, and a wording bug tells the reader a live code is already dead.
describe('the invitation code window', () => {
  const {
    INVITE_CODE_TTL_MIN, RESET_CODE_TTL_MIN, RESET_CODE_MAX_ATTEMPTS,
  } = require('../src/utils/resetCodes');

  it('is 24 hours — SP 800-63-4 Vol. A §3.8 for a code sent by email', () => {
    // The number is written out rather than derived, so moving it is a decision
    // somebody makes here as well as there. It was 7 * 24 * 60 until §85.
    expect(INVITE_CODE_TTL_MIN).toBe(24 * 60);
  });

  it('is still LONGER than a reset, because the recipient did not ask for it', () => {
    // The two must not converge by accident: a reset lands on somebody sitting
    // on the page, an invitation on somebody who may be mid-clinic.
    expect(INVITE_CODE_TTL_MIN).toBeGreaterThan(RESET_CODE_TTL_MIN);
  });

  it('leans on the attempt limit rather than the digit count', () => {
    // What makes six digits survivable across any window at all. If this ever
    // rises, the window argument in resetCodes.js stops holding.
    expect(RESET_CODE_MAX_ATTEMPTS).toBe(5);
  });
});

describe('the invitation email', () => {
  const { buildInviteEmail } = require('../src/utils/mailer');
  const { INVITE_CODE_TTL_MIN, RESET_CODE_MAX_ATTEMPTS } = require('../src/utils/resetCodes');

  const build = (over = {}) => buildInviteEmail({
    code: '123456',
    name: 'Dr Example',
    role: 'medical staff',
    invitedBy: 'Admin User',
    expiresInMinutes: INVITE_CODE_TTL_MIN,
    maxAttempts: RESET_CODE_MAX_ATTEMPTS,
    siteUrl: 'https://airms-web.vercel.app',
    ...over,
  });

  it('states the real window in words a person would use', () => {
    expect(build().text).toContain('expires in 24 hours');
  });

  // THE DEFECT THIS REPLACED. The call site passed
  // `Math.round(TTL / 1440)` days, which at 24 hours prints "1 days" and at
  // anything shorter prints "0 days" — an email telling its reader the code is
  // already dead. Asserted as behaviour across the range rather than as the
  // absence of one string.
  it('never prints a plural 1 or a zero window, at any TTL', () => {
    const cases = [
      [7 * 24 * 60, '7 days'],
      [24 * 60, '24 hours'],
      [60, '1 hour'],
      [10, '10 minutes'],
      [1, '1 minute'],
    ];
    cases.forEach(([mins, expected]) => {
      const text = build({ expiresInMinutes: mins }).text;
      expect(text).toContain(`expires in ${expected}`);
      expect(text).not.toMatch(/expires in 0 /);
      expect(text).not.toMatch(/expires in 1 (days|hours|minutes)\b/);
    });
  });

  it('degrades to words rather than printing NaN on a missing window', () => {
    // The mailer is called from one place, but a unit that prints "expires in
    // NaN days" into a clinician's inbox is worse than one that hedges.
    [undefined, null, 0, -5, 'soon'].forEach((bad) => {
      const text = build({ expiresInMinutes: bad }).text;
      expect(text).toContain('expires in a short time');
      expect(text).not.toMatch(/NaN|undefined|null/);
    });
  });

  // The 24-hour window is only reasonable BECAUSE this path exists, and the
  // invitee is the one person who cannot be told about it afterwards.
  it('names the self-service remedy, since the window is short', () => {
    expect(build().text).toMatch(/Forgot password/i);
    expect(build().text).toMatch(/do not need to ask anybody/i);
  });

  it('still says who invited them and that nobody sees the password', () => {
    const text = build().text;
    expect(text).toContain('Admin User at Institut Sukan Negara');
    expect(text).toContain('Nobody at ISN knows or can see the password you choose');
    expect(text).toContain('123456');
  });
});

// The page the invitee lands on must point at the self-service path rather than
// at a person. SOURCE check, like athleteDisclosure.test.js: the copy is static
// JSX and mounting the page to read one sentence is a poor trade.
describe('the activation page tells an invitee what to do with a dead code', () => {
  const fs = require('fs');
  const path = require('path');
  const raw = fs.readFileSync(
    path.join(__dirname, '..', '..', 'frontend', 'src', 'app', 'activate', 'page.tsx'),
    'utf8',
  );

  // COMMENTS STRIPPED FIRST, and the canary below is why.
  //
  // The JSX comment beside this copy QUOTES the old wording, to record what was
  // replaced. A naive search for that wording therefore matched the comment and
  // failed against a page that renders the right thing — which is the mirror of
  // SILENT_FAILURES 3s, where a stripper that matched nothing passed. CRLF is
  // normalised before anything else because `.` does not match `\r`.
  const page = raw
    .replace(/\r\n/g, '\n')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^\s*\/\/.*$/gm, '');

  it('actually strips the comments it claims to — on THIS file', () => {
    // The floor. Without it, a stripper that silently matched nothing would
    // make the assertion below pass or fail for reasons unrelated to the copy.
    expect(raw).toMatch(/\{\/\*/);
    expect(page).not.toMatch(/\{\/\*/);
    expect(page).toMatch(/Activate account/); // the real copy survived
  });

  it('links to forgot-password', () => {
    expect(page).toMatch(/href="\/forgot-password"/);
  });

  it('does not send them to an administrator as the FIRST answer', () => {
    // It may still mention that an administrator can re-send — that is true and
    // useful. What must not come back is the version where that was the only
    // option offered.
    expect(page.indexOf('/forgot-password')).toBeGreaterThanOrEqual(0);
    expect(page.search(/Ask the administrator/i)).toBe(-1);
  });
});
