import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  buildNetworkGraph,
  extractEntitiesFromText,
  findShortestPath,
  generateSuspiciousAlerts,
  recommendOfficersForCase,
  simulateDisruption,
} from './server/analytics.ts';
import { generateSeedDatabase } from './server/seedData.ts';
import type {
  AuditLogEntry,
  AuthUser,
  CaseStatus,
  GraphEdge,
  GraphNode,
  PersonRecord,
  SuspiciousAlert,
  UserRole,
  VictimRecord,
} from './src/types/domain.ts';

dotenv.config();

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

// Password hashing via Node scrypt
function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): string {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

// Minimal HS256 JWT implementation
function signJwt(payload: Record<string, unknown>, expiresInSec = 3600): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + expiresInSec })).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// Initialize synthetic database
const db = generateSeedDatabase();
const graph = buildNetworkGraph(db);
const alerts: SuspiciousAlert[] = generateSuspiciousAlerts(db, graph);

// Immutable SHA-256 chained audit log
const auditLogs: AuditLogEntry[] = [];
function appendAudit(
  actorEmail: string,
  actorRole: UserRole,
  action: AuditLogEntry['action'],
  resourceType: string,
  resourceId: string,
  detail: string
) {
  const prevHash = auditLogs.length > 0 ? auditLogs[0].hash : 'GENESIS_0000000000000000';
  const timestamp = new Date().toISOString();
  const payload = `${prevHash}|${timestamp}|${actorEmail}|${actorRole}|${action}|${resourceType}|${resourceId}|${detail}`;
  const hash = crypto.createHash('sha256').update(payload).digest('hex').slice(0, 24);
  auditLogs.unshift({
    id: `AUD-${String(auditLogs.length + 1).padStart(5, '0')}`,
    timestamp,
    actorEmail,
    actorRole,
    action,
    resourceType,
    resourceId,
    detail,
    hash,
    prevHash,
  });
}

// Seed initial system ingestion audit records
appendAudit('system@netragraph.gov', 'Admin', 'INGEST', 'DataSource', 'SRC-01..07', 'Loaded 500 persons, 50 FIRs, 5,000 CDRs, 2,000 transactions, 40 officers');
appendAudit('system@netragraph.gov', 'Admin', 'CREATE', 'SuspiciousAlert', 'ALT-001..008', 'Generated 8 rule & ML outlier intelligence alerts');

// Server-side user store (no hardcoded passwords!)
interface StoredUser extends AuthUser {
  passwordHash: string | null;
  active: boolean;
}

const users: StoredUser[] = [
  {
    id: 'USR-01',
    email: 'commander.admin@netragraph.gov',
    name: 'DCP Arvind Kulkarni',
    badgeNo: 'NG-1001',
    role: 'Admin',
    unit: 'Central Intelligence Command',
    rank: 'DCP',
    passwordHash: null,
    active: true,
  },
  {
    id: 'USR-02',
    email: 'senior.officer@netragraph.gov',
    name: 'ACP Meera Deshmukh',
    badgeNo: 'NG-1014',
    role: 'Senior Officer',
    unit: 'Organized Crime Directorate',
    rank: 'ACP',
    passwordHash: null,
    active: true,
  },
  {
    id: 'USR-03',
    email: 'investigator@netragraph.gov',
    name: 'Insp. Rohan Nair',
    badgeNo: 'NG-1042',
    role: 'Investigator',
    unit: 'Cyber & Financial Crimes',
    rank: 'Inspector',
    passwordHash: null,
    active: true,
  },
  {
    id: 'USR-04',
    email: 'analyst@netragraph.gov',
    name: 'Analyst Priya Sharma',
    badgeNo: 'NG-1088',
    role: 'Analyst',
    unit: 'Network Forensics Unit',
    rank: 'Senior Analyst',
    passwordHash: null,
    active: true,
  },
  {
    id: 'USR-05',
    email: 'viewer.oversight@netragraph.gov',
    name: 'Inspector-Audit R. Menon',
    badgeNo: 'NG-1102',
    role: 'Viewer',
    unit: 'Compliance & Legal Oversight',
    rank: 'Observer',
    passwordHash: null,
    active: true,
  },
];

let adminClaimed = false;
const pending2fa = new Map<string, { userId: string; code: string; expiresAt: number }>();

const modelSettings = {
  isolationForestContamination: 0.02,
  structuringThresholdINR: 50000,
  burstCallsWindowMinutes: 120,
  burstCallsMinCount: 10,
  fuzzyDuplicateThreshold: 0.82,
  sessionTimeoutMinutes: 60,
  dataRetentionDays: 365,
  dpdpMaskingEnabled: true,
};

const scheduledReports = [
  {
    id: 'REP-01',
    title: 'Weekly Syndicate Centrality & High-Risk Digest',
    cadence: 'Every Monday 07:00 IST',
    scope: 'All Active Syndicates',
    recipientUnit: 'Central Intelligence Command',
    lastGenerated: '2026-12-07T07:00:00Z',
    format: 'PDF',
  },
  {
    id: 'REP-02',
    title: 'FIU Mule Account Fan-In Escalation Summary',
    cadence: 'Daily 18:00 IST',
    scope: 'Financial Alerts (Critical/High)',
    recipientUnit: 'Cyber & Financial Crimes',
    lastGenerated: '2026-12-12T18:00:00Z',
    format: 'PDF',
  },
];

function maskVictim(v: VictimRecord, role: UserRole, unmaskedIds?: Set<string>): VictimRecord {
  const canSeeRaw = role === 'Admin' || role === 'Senior Officer' || role === 'Investigator';
  if (canSeeRaw || unmaskedIds?.has(v.id)) {
    return { ...v, masked: false };
  }
  const parts = v.name.split(' ');
  const maskedName = parts.map((p) => `${p[0]}${'*'.repeat(Math.max(2, p.length - 1))}`).join(' ');
  return {
    ...v,
    name: maskedName,
    phone: `+91-XXXX-${v.phone.slice(-4)}`,
    address: `[MASKED DISTRICT BLOCK], ${v.district}`,
    govId: `VIC-SYN-****${v.govId.slice(-2)}`,
    masked: true,
  };
}

function hasRole(user: AuthUser, allowed: UserRole[]): boolean {
  return allowed.includes(user.role);
}

declare global {
  // eslint-disable-next-line no-var
  var __authUser: AuthUser | undefined;
}

interface AuthedRequest extends express.Request {
  user?: AuthUser;
}

function requireAuth(req: AuthedRequest, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = authHeader.slice(7);
  const payload = verifyJwt(token);
  if (!payload || typeof payload.sub !== 'string' || typeof payload.role !== 'string') {
    res.status(401).json({ error: 'Session expired or invalid token' });
    return;
  }
  req.user = {
    id: payload.sub,
    email: String(payload.email || ''),
    name: String(payload.name || ''),
    badgeNo: String(payload.badgeNo || ''),
    role: payload.role as UserRole,
    unit: String(payload.unit || ''),
    rank: String(payload.rank || ''),
  };
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'NetraGraph API', records: { persons: db.persons.length, cases: db.cases.length, cdrs: db.cdrs.length, transactions: db.transactions.length, officers: db.officers.length } });
  });

  // Auth: Bootstrap status (whether admin has been claimed or ADMIN_PASSCODE is configured)
  app.get('/api/auth/bootstrap-status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({
      claimed: envConfigured || adminClaimed,
      envConfigured,
      defaultAdminEmail: users[0].email,
      availableRoles: users.map((u) => ({ email: u.email, role: u.role, name: u.name, unit: u.unit })),
    });
  });

  // Auth: One-time first-run admin setup
  app.post('/api/auth/claim-admin', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    if (envConfigured || adminClaimed) {
      res.status(409).json({ error: 'Command center administrator is already initialized.' });
      return;
    }
    const { password, email } = req.body as { password?: string; email?: string };
    if (!password || password.length < 8) {
      res.status(400).json({ error: 'Passcode must be at least 8 characters.' });
      return;
    }
    const hash = hashPassword(password);
    // Assign the chosen credential hash to the Admin and role preview accounts so operator can test all roles cleanly
    for (const u of users) {
      u.passwordHash = hash;
    }
    if (email && email.includes('@')) {
      users[0].email = email.trim().toLowerCase();
    }
    adminClaimed = true;
    appendAudit(users[0].email, 'Admin', 'AUTH', 'CommandCenter', 'BOOTSTRAP', 'Administrator credentials initialized via scrypt');
    res.json({ ok: true, adminEmail: users[0].email });
  });

  // Auth: Step 1 Login -> returns 2FA challenge
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.active);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials or inactive account.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;
    if (envPasscode && user.role === 'Admin') {
      const a = Buffer.from(password);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (user.passwordHash) {
      valid = verifyPassword(password, user.passwordHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const challengeId = crypto.randomBytes(16).toString('hex');
    const code = String(crypto.randomInt(100000, 999999));
    pending2fa.set(challengeId, { userId: user.id, code, expiresAt: Date.now() + 5 * 60 * 1000 });
    res.json({
      requires2FA: true,
      challengeId,
      // Sandbox display hint for synthetic command-center testing without SMS gateway
      sandboxVerificationCode: code,
      userPreview: { name: user.name, role: user.role, badgeNo: user.badgeNo },
    });
  });

  // Auth: Step 2 Verify 2FA -> issues signed JWT
  app.post('/api/auth/verify-2fa', (req, res) => {
    const { challengeId, code } = req.body as { challengeId?: string; code?: string };
    if (!challengeId || !code) {
      res.status(400).json({ error: 'Challenge ID and 6-digit verification code are required.' });
      return;
    }
    const entry = pending2fa.get(challengeId);
    if (!entry || entry.expiresAt < Date.now()) {
      pending2fa.delete(challengeId || '');
      res.status(401).json({ error: '2FA challenge expired. Please sign in again.' });
      return;
    }
    if (entry.code !== code.trim()) {
      res.status(401).json({ error: 'Incorrect 6-digit verification code.' });
      return;
    }
    pending2fa.delete(challengeId);
    const user = users.find((u) => u.id === entry.userId)!;
    const token = signJwt(
      {
        sub: user.id,
        email: user.email,
        name: user.name,
        badgeNo: user.badgeNo,
        role: user.role,
        unit: user.unit,
        rank: user.rank,
        rootAdmin: user.role === 'Admin',
      },
      modelSettings.sessionTimeoutMinutes * 60
    );
    appendAudit(user.email, user.role, 'AUTH', 'Session', user.id, `Signed in with 2FA verification (${user.role})`);
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        badgeNo: user.badgeNo,
        role: user.role,
        unit: user.unit,
        rank: user.rank,
      },
    });
  });

  // Auth: Switch RBAC Role (only permitted for authenticated Admin or rootAdmin session for RBAC testing)
  app.post('/api/auth/switch-role', requireAuth, (req: AuthedRequest, res) => {
    const authHeader = req.headers.authorization!;
    const payload = verifyJwt(authHeader.slice(7));
    if (!payload?.rootAdmin && req.user!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Administrator sessions can switch preview roles.' });
      return;
    }
    const { role } = req.body as { role?: UserRole };
    const target = users.find((u) => u.role === role);
    if (!target) {
      res.status(400).json({ error: 'Unknown role.' });
      return;
    }
    const token = signJwt(
      {
        sub: target.id,
        email: target.email,
        name: target.name,
        badgeNo: target.badgeNo,
        role: target.role,
        unit: target.unit,
        rank: target.rank,
        rootAdmin: true,
      },
      modelSettings.sessionTimeoutMinutes * 60
    );
    appendAudit(req.user!.email, req.user!.role, 'AUTH', 'RoleSwitch', target.role, `Switched RBAC session view to ${target.role}`);
    res.json({
      token,
      user: {
        id: target.id,
        email: target.email,
        name: target.name,
        badgeNo: target.badgeNo,
        role: target.role,
        unit: target.unit,
        rank: target.rank,
      },
    });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body as { email?: string };
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid official email is required.' });
      return;
    }
    appendAudit(email.trim(), 'Viewer', 'AUTH', 'PasswordReset', email.trim(), 'Password reset request logged for Unit Security Officer');
    res.json({ ok: true, message: 'If that official email exists in the registry, a reset authorization ticket has been queued with your Unit Security Officer.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  // Dashboard Summary
  app.get('/api/dashboard', requireAuth, (_req: AuthedRequest, res) => {
    const openCases = db.cases.filter((c) => c.status === 'Open' || c.status === 'Under Investigation').length;
    const activeAlerts = alerts.filter((a) => a.status === 'New' || a.status === 'Reviewing').length;
    const networksFound = 5;
    const recordsIngested = db.dataSources.reduce((sum, s) => sum + s.recordCount, 0);

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const crimeTrends = months.map((m, idx) => ({
      month: m,
      cyberFraud: 12 + ((idx * 5) % 19) + (idx > 8 ? 6 : 0),
      narcotics: 7 + ((idx * 3) % 11),
      extortion: 5 + ((idx * 4) % 9),
      trafficking: 3 + ((idx * 2) % 6),
    }));

    const districtMap = new Map<string, { district: string; lat: number; lng: number; incidents: number; highRiskCount: number }>();
    for (const c of db.cases) {
      const existing = districtMap.get(c.district);
      if (existing) {
        existing.incidents += 1;
        if (c.severity === 'Critical' || c.severity === 'High') existing.highRiskCount += 1;
      } else {
        districtMap.set(c.district, {
          district: c.district,
          lat: c.lat,
          lng: c.lng,
          incidents: 1,
          highRiskCount: c.severity === 'Critical' || c.severity === 'High' ? 1 : 0,
        });
      }
    }

    const topRiskPersons = [...db.persons].sort((a, b) => b.riskScore - a.riskScore).slice(0, 6);

    res.json({
      kpis: { openCases, activeAlerts, networksFound, recordsIngested },
      crimeTrends,
      topRiskPersons,
      latestAlerts: alerts.slice(0, 5),
      recentAudit: auditLogs.slice(0, 6),
      hotspots: Array.from(districtMap.values()),
    });
  });

  // Criminal Persons
  app.get('/api/persons', requireAuth, (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').toLowerCase();
    const gang = String(req.query.gang || '');
    const status = String(req.query.status || '');
    const minRisk = Number(req.query.minRisk || 0);

    let list = db.persons;
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.phones.some((ph) => ph.includes(q)) ||
          p.vehicles.some((v) => v.toLowerCase().includes(q)) ||
          p.district.toLowerCase().includes(q) ||
          p.crimeTypes.some((ct) => ct.toLowerCase().includes(q))
      );
    }
    if (gang) list = list.filter((p) => p.gangOrganization === gang);
    if (status) list = list.filter((p) => p.arrestBailStatus === status);
    if (minRisk > 0) list = list.filter((p) => p.riskScore >= minRisk);

    res.json({ total: list.length, items: list });
  });

  app.get('/api/persons/:id', requireAuth, (req: AuthedRequest, res) => {
    const person = db.persons.find((p) => p.id === req.params.id);
    if (!person) {
      res.status(404).json({ error: 'Person record not found' });
      return;
    }
    appendAudit(req.user!.email, req.user!.role, 'VIEW', 'Person', person.id, `Viewed criminal profile ${person.name}`);
    const linkedCases = db.cases.filter((c) => person.linkedCaseIds.includes(c.id) || c.accusedIds.includes(person.id));
    const personCdrs = db.cdrs.filter((c) => c.callerPersonId === person.id || c.receiverPersonId === person.id).slice(0, 40);
    const personTxns = db.transactions.filter((t) => t.fromPersonId === person.id || t.toPersonId === person.id).slice(0, 40);
    const associates = graph.edges
      .filter((e) => e.source === person.id || e.target === person.id)
      .map((e) => {
        const otherId = e.source === person.id ? e.target : e.source;
        const otherPerson = db.persons.find((p) => p.id === otherId);
        return { edge: e, targetId: otherId, targetName: otherPerson?.name || otherId, targetType: otherPerson ? 'person' : 'entity' };
      });
    res.json({ person, linkedCases, cdrs: personCdrs, transactions: personTxns, associates });
  });

  app.post('/api/persons', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator'])) {
      res.status(403).json({ error: 'Insufficient role privileges to create criminal records.' });
      return;
    }
    const body = req.body as Partial<PersonRecord>;
    if (!body.name || !body.district) {
      res.status(400).json({ error: 'Name and district are required.' });
      return;
    }
    const id = `PER-${String(db.persons.length + 1).padStart(4, '0')}`;
    const newPerson: PersonRecord = {
      id,
      name: body.name.trim(),
      aliases: body.aliases || [],
      age: Number(body.age || 32),
      gender: body.gender || 'Male',
      address: body.address || `Sector 4, ${body.district}`,
      district: body.district,
      lat: 19.076,
      lng: 72.877,
      phones: body.phones || [],
      vehicles: body.vehicles || [],
      govId: body.govId || `SYN-ID-${900000 + db.persons.length}`,
      bankAccounts: body.bankAccounts || [],
      crimeTypes: body.crimeTypes?.length ? body.crimeTypes : ['Cyber Financial Fraud'],
      pastCasesCount: Number(body.pastCasesCount || 1),
      linkedCaseIds: [],
      arrestBailStatus: body.arrestBailStatus || 'Suspect',
      gangOrganization: body.gangOrganization || 'Independent / Unaffiliated',
      riskScore: Math.min(100, Math.max(10, Number(body.riskScore || 58))),
      riskFactors: [
        { label: 'Manual Investigator Assessment', points: 25, maxPoints: 30, detail: 'Created via Command Center entry' },
        { label: 'Network Centrality & Syndicate Link', points: 15, maxPoints: 25, detail: body.gangOrganization || 'Independent' },
        { label: 'Financial / CDR Anomaly Frequency', points: 10, maxPoints: 25, detail: 'Pending ingestion correlation' },
        { label: 'Escalation & Recidivism Velocity', points: 8, maxPoints: 20, detail: 'Baseline' },
      ],
      pattern: db.persons[0].pattern,
      sourceName: 'Manual Investigator Entry',
      dateCollected: new Date().toISOString().slice(0, 10),
      reliabilityGrade: body.reliabilityGrade || 'B',
      notes: body.notes || '',
    };
    db.persons.unshift(newPerson);
    appendAudit(req.user!.email, req.user!.role, 'CREATE', 'Person', newPerson.id, `Created criminal profile ${newPerson.name}`);
    res.status(201).json(newPerson);
  });

  app.put('/api/persons/:id', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator'])) {
      res.status(403).json({ error: 'Insufficient role privileges to edit criminal records.' });
      return;
    }
    const idx = db.persons.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Person not found' });
      return;
    }
    const existing = db.persons[idx];
    const updates = req.body as Partial<PersonRecord>;
    db.persons[idx] = {
      ...existing,
      name: updates.name ?? existing.name,
      age: updates.age ?? existing.age,
      district: updates.district ?? existing.district,
      address: updates.address ?? existing.address,
      arrestBailStatus: updates.arrestBailStatus ?? existing.arrestBailStatus,
      gangOrganization: updates.gangOrganization ?? existing.gangOrganization,
      phones: updates.phones ?? existing.phones,
      vehicles: updates.vehicles ?? existing.vehicles,
      notes: updates.notes ?? existing.notes,
      riskScore: updates.riskScore ?? existing.riskScore,
    };
    appendAudit(req.user!.email, req.user!.role, 'UPDATE', 'Person', existing.id, `Updated fields on ${db.persons[idx].name}`);
    res.json(db.persons[idx]);
  });

  // Victim Records (with Role-Based Masking)
  app.get('/api/victims', requireAuth, (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').toLowerCase();
    const repeatOnly = req.query.repeatOnly === 'true';
    let list = db.victims;
    if (q) {
      list = list.filter(
        (v) =>
          v.displayCode.toLowerCase().includes(q) ||
          v.firNumber.toLowerCase().includes(q) ||
          v.crimeType.toLowerCase().includes(q) ||
          v.district.toLowerCase().includes(q) ||
          v.targetingProfile.toLowerCase().includes(q)
      );
    }
    if (repeatOnly) list = list.filter((v) => v.repeatVictim);

    const maskedList = list.map((v) => maskVictim(v, req.user!.role));
    res.json({ total: maskedList.length, items: maskedList });
  });

  app.get('/api/victims/analytics/summary', requireAuth, (_req: AuthedRequest, res) => {
    const repeatCount = db.victims.filter((v) => v.repeatVictim).length;
    const byProfile = new Map<string, { profile: string; count: number; totalLoss: number }>();
    const byDistrict = new Map<string, { district: string; count: number; repeatCount: number }>();
    const byRelation = new Map<string, number>();

    for (const v of db.victims) {
      const p = byProfile.get(v.targetingProfile) || { profile: v.targetingProfile, count: 0, totalLoss: 0 };
      p.count += 1;
      p.totalLoss += v.lossAmountINR;
      byProfile.set(v.targetingProfile, p);

      const d = byDistrict.get(v.district) || { district: v.district, count: 0, repeatCount: 0 };
      d.count += 1;
      if (v.repeatVictim) d.repeatCount += 1;
      byDistrict.set(v.district, d);

      byRelation.set(v.relationToAccused, (byRelation.get(v.relationToAccused) || 0) + 1);
    }

    // Serial accused appearing across multiple victims
    const accusedCounts = new Map<string, number>();
    for (const v of db.victims) {
      for (const acc of v.linkedAccusedIds) {
        accusedCounts.set(acc, (accusedCounts.get(acc) || 0) + 1);
      }
    }
    const serialOffenders = Array.from(accusedCounts.entries())
      .map(([personId, victimCount]) => ({
        personId,
        name: db.persons.find((p) => p.id === personId)?.name || personId,
        victimCount,
      }))
      .sort((a, b) => b.victimCount - a.victimCount)
      .slice(0, 6);

    res.json({
      totalVictims: db.victims.length,
      repeatVictimsCount: repeatCount,
      targetingProfiles: Array.from(byProfile.values()),
      districtClusters: Array.from(byDistrict.values()).map((d) => ({
        ...d,
        underReportingIndex: d.count < 14 ? 'High Under-Reporting Risk' : 'Nominal Reporting',
      })),
      relationBreakdown: Array.from(byRelation.entries()).map(([relation, count]) => ({ relation, count })),
      serialOffenders,
    });
  });

  app.post('/api/victims/:id/unmask', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator'])) {
      res.status(403).json({ error: 'Only Investigators, Senior Officers, or Admins can unmask protected victim identity fields.' });
      return;
    }
    const victim = db.victims.find((v) => v.id === req.params.id);
    if (!victim) {
      res.status(404).json({ error: 'Victim record not found' });
      return;
    }
    appendAudit(req.user!.email, req.user!.role, 'UNMASK', 'Victim', victim.id, `Unmasked sensitive PII for ${victim.displayCode}`);
    res.json({ ...victim, masked: false });
  });

  // Cases / FIRs
  app.get('/api/cases', requireAuth, (req: AuthedRequest, res) => {
    const status = String(req.query.status || '');
    const q = String(req.query.q || '').toLowerCase();
    let list = db.cases;
    if (status) list = list.filter((c) => c.status === status);
    if (q) {
      list = list.filter(
        (c) =>
          c.firNumber.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q) ||
          c.crimeType.toLowerCase().includes(q)
      );
    }
    res.json({ total: list.length, items: list });
  });

  app.get('/api/cases/:id', requireAuth, (req: AuthedRequest, res) => {
    const caseObj = db.cases.find((c) => c.id === req.params.id);
    if (!caseObj) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }
    const accused = db.persons.filter((p) => caseObj.accusedIds.includes(p.id));
    const victims = db.victims.filter((v) => caseObj.victimIds.includes(v.id)).map((v) => maskVictim(v, req.user!.role));
    const assignedOfficer = db.officers.find((o) => o.id === caseObj.assignedOfficerId) || null;
    const linkedCases = db.cases.filter((c) => caseObj.linkedCaseIds.includes(c.id));
    appendAudit(req.user!.email, req.user!.role, 'VIEW', 'Case', caseObj.id, `Accessed case dossier ${caseObj.firNumber}`);
    res.json({ caseObj, accused, victims, assignedOfficer, linkedCases });
  });

  app.patch('/api/cases/:id', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator'])) {
      res.status(403).json({ error: 'Insufficient role privileges to update case status or assignments.' });
      return;
    }
    const caseObj = db.cases.find((c) => c.id === req.params.id);
    if (!caseObj) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }
    const { status, assignedOfficerId, toggleTaskId } = req.body as {
      status?: CaseStatus;
      assignedOfficerId?: string;
      toggleTaskId?: string;
    };
    if (status) {
      caseObj.status = status;
      appendAudit(req.user!.email, req.user!.role, 'UPDATE', 'Case', caseObj.id, `Changed ${caseObj.firNumber} status to ${status}`);
    }
    if (assignedOfficerId) {
      const off = db.officers.find((o) => o.id === assignedOfficerId);
      if (off) {
        caseObj.assignedOfficerId = off.id;
        caseObj.assignedTeam = [
          { role: 'Lead Investigator', officerId: off.id, name: off.name },
          ...caseObj.assignedTeam.filter((t) => t.role !== 'Lead Investigator'),
        ];
        off.currentWorkload = Math.min(off.maxCapacity, off.currentWorkload + 1);
        appendAudit(req.user!.email, req.user!.role, 'ASSIGN', 'Case', caseObj.id, `Assigned ${off.name} (${off.badgeNo}) to ${caseObj.firNumber}`);
      }
    }
    if (toggleTaskId) {
      const t = caseObj.tasks.find((tsk) => tsk.id === toggleTaskId);
      if (t) t.done = !t.done;
    }
    res.json(caseObj);
  });

  app.post('/api/cases/:id/notes', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator', 'Analyst'])) {
      res.status(403).json({ error: 'Viewers cannot add investigative notes.' });
      return;
    }
    const caseObj = db.cases.find((c) => c.id === req.params.id);
    if (!caseObj) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }
    const { text } = req.body as { text?: string };
    if (!text?.trim()) {
      res.status(400).json({ error: 'Note text is required.' });
      return;
    }
    const note = {
      id: `NOTE-${Date.now()}`,
      author: req.user!.name,
      timestamp: new Date().toISOString(),
      text: text.trim(),
    };
    caseObj.notes.unshift(note);
    appendAudit(req.user!.email, req.user!.role, 'CREATE', 'CaseNote', caseObj.id, `Added investigator note to ${caseObj.firNumber}`);
    res.status(201).json(note);
  });

  // Graph Explorer Endpoints
  app.get('/api/graph', requireAuth, (req: AuthedRequest, res) => {
    const nodeTypes = String(req.query.nodeTypes || '').split(',').filter(Boolean);
    const edgeTypes = String(req.query.edgeTypes || '').split(',').filter(Boolean);
    const minWeight = Number(req.query.minWeight || 0);
    const maxDate = String(req.query.maxDate || '');

    let nodes = graph.nodes;
    if (nodeTypes.length > 0) {
      nodes = nodes.filter((n) => nodeTypes.includes(n.type));
    }
    const nodeSet = new Set(nodes.map((n) => n.id));
    let edges = graph.edges.filter((e) => nodeSet.has(e.source) && nodeSet.has(e.target));
    if (edgeTypes.length > 0) {
      edges = edges.filter((e) => edgeTypes.includes(e.type));
    }
    if (minWeight > 0) {
      edges = edges.filter((e) => e.weight >= minWeight);
    }
    if (maxDate) {
      edges = edges.filter((e) => e.timestamp <= maxDate);
    }

    res.json({ nodes, edges });
  });

  app.get('/api/graph/shortest-path', requireAuth, (req: AuthedRequest, res) => {
    const from = String(req.query.from || '');
    const to = String(req.query.to || '');
    if (!from || !to) {
      res.status(400).json({ error: 'Both from and to node IDs are required.' });
      return;
    }
    const result = findShortestPath(graph, from, to);
    res.json(result);
  });

  app.get('/api/graph/expand/:nodeId', requireAuth, (req: AuthedRequest, res) => {
    const nodeId = req.params.nodeId;
    const connectedEdges = graph.edges.filter((e) => e.source === nodeId || e.target === nodeId);
    const neighborIds = new Set<string>([nodeId]);
    for (const e of connectedEdges) {
      neighborIds.add(e.source);
      neighborIds.add(e.target);
    }
    const nodes = graph.nodes.filter((n) => neighborIds.has(n.id));
    res.json({ nodes, edges: connectedEdges });
  });

  app.post('/api/graph/add-entities', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator', 'Analyst'])) {
      res.status(403).json({ error: 'Insufficient role privileges to mutate the knowledge graph.' });
      return;
    }
    const { entities, sourceLabel } = req.body as {
      entities: { text: string; label: string; matchedPersonId?: string }[];
      sourceLabel?: string;
    };
    if (!Array.isArray(entities) || entities.length === 0) {
      res.status(400).json({ error: 'No entities provided.' });
      return;
    }

    const typeMap: Record<string, GraphNode['type']> = {
      PERSON: 'person',
      PHONE: 'phone',
      VEHICLE: 'vehicle',
      LOCATION: 'location',
      ORG: 'organization',
      ACCOUNT: 'account',
      WEAPON: 'event',
      DATE: 'event',
    };

    const createdNodes: GraphNode[] = [];
    const createdEdges: GraphEdge[] = [];
    const anchorId = `EVT-NLP-${Date.now().toString().slice(-5)}`;
    const anchorNode: GraphNode = {
      id: anchorId,
      label: sourceLabel || 'NLP FIR Intake',
      type: 'event',
      community: 0,
      influenceScore: 52,
      riskScore: 70,
      sourceName: 'Entity Extraction Studio',
      reliabilityGrade: 'B',
      meta: { extractedAt: new Date().toISOString() },
    };
    graph.nodes.push(anchorNode);
    createdNodes.push(anchorNode);

    for (const ent of entities) {
      const nodeId = ent.matchedPersonId || `NLP-${ent.label}-${ent.text.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`;
      if (!graph.nodes.some((n) => n.id === nodeId)) {
        const newNode: GraphNode = {
          id: nodeId,
          label: ent.text,
          type: typeMap[ent.label] || 'event',
          community: 0,
          influenceScore: 40,
          riskScore: 60,
          sourceName: 'Entity Extraction Studio',
          reliabilityGrade: 'B',
          meta: { extractedLabel: ent.label },
        };
        graph.nodes.push(newNode);
        createdNodes.push(newNode);
      }
      const edge: GraphEdge = {
        id: `E-NLP-${anchorId}-${nodeId}`,
        source: nodeId,
        target: anchorId,
        type: 'associate',
        weight: 4,
        timestamp: new Date().toISOString().slice(0, 10),
        label: `Extracted ${ent.label}`,
        sourceName: 'Entity Extraction Studio',
        reliabilityGrade: 'B',
      };
      graph.edges.push(edge);
      createdEdges.push(edge);
    }

    appendAudit(req.user!.email, req.user!.role, 'CREATE', 'GraphEntities', anchorId, `Added ${createdNodes.length} extracted entities to live network graph`);
    res.status(201).json({ addedNodes: createdNodes.length, addedEdges: createdEdges.length, anchorId });
  });

  // Key Influencers & Disruption Simulation
  app.get('/api/influencers', requireAuth, (_req: AuthedRequest, res) => {
    res.json({ items: graph.influencers });
  });

  app.post('/api/influencers/disrupt', requireAuth, (req: AuthedRequest, res) => {
    const { removedIds } = req.body as { removedIds?: string[] };
    const result = simulateDisruption(graph, Array.isArray(removedIds) ? removedIds : []);
    res.json(result);
  });

  // Suspicious Pattern Alerts
  app.get('/api/alerts', requireAuth, (req: AuthedRequest, res) => {
    const category = String(req.query.category || '');
    const status = String(req.query.status || '');
    const severity = String(req.query.severity || '');
    let list = alerts;
    if (category) list = list.filter((a) => a.category === category);
    if (status) list = list.filter((a) => a.status === status);
    if (severity) list = list.filter((a) => a.severity === severity);
    res.json({ total: list.length, items: list });
  });

  app.patch('/api/alerts/:id', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator', 'Analyst'])) {
      res.status(403).json({ error: 'Viewers cannot modify alert triage status.' });
      return;
    }
    const alert = alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    const { status, assignedOfficerId } = req.body as { status?: SuspiciousAlert['status']; assignedOfficerId?: string | null };
    if (status) alert.status = status;
    if (assignedOfficerId !== undefined) alert.assignedOfficerId = assignedOfficerId;
    appendAudit(req.user!.email, req.user!.role, 'UPDATE', 'SuspiciousAlert', alert.id, `Updated alert status=${alert.status} officer=${alert.assignedOfficerId || 'Unassigned'}`);
    res.json(alert);
  });

  app.post('/api/alerts/:id/feedback', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator', 'Analyst'])) {
      res.status(403).json({ error: 'Viewers cannot submit model feedback.' });
      return;
    }
    const alert = alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }
    const { verdict, note } = req.body as { verdict?: 'Confirmed' | 'False positive'; note?: string };
    if (verdict) alert.status = verdict;
    if (note) alert.feedbackNote = note;
    appendAudit(req.user!.email, req.user!.role, 'FEEDBACK', 'MLModelFeedback', alert.id, `Marked ${verdict || 'reviewed'}: ${note || ''}`);
    res.json(alert);
  });

  // Map & Hotspots
  app.get('/api/map/hotspots', requireAuth, (req: AuthedRequest, res) => {
    const crimeType = String(req.query.crimeType || '');
    const casesList = crimeType ? db.cases.filter((c) => c.crimeType === crimeType) : db.cases;
    const movements = db.persons.slice(0, 25).map((p) => ({
      personId: p.id,
      name: p.name,
      gang: p.gangOrganization,
      riskScore: p.riskScore,
      points: p.pattern.geographicPattern.hotspots,
      vehicle: p.vehicles[0] || null,
    }));
    res.json({
      cases: casesList.map((c) => ({
        id: c.id,
        firNumber: c.firNumber,
        title: c.title,
        crimeType: c.crimeType,
        severity: c.severity,
        district: c.district,
        lat: c.lat,
        lng: c.lng,
        incidentDate: c.incidentDate,
        vehicleInvolved: c.vehicleInvolved,
      })),
      movements,
    });
  });

  // Timeline & Event Analysis
  app.get('/api/timeline/:type/:id', requireAuth, (req: AuthedRequest, res) => {
    const { type, id } = req.params;
    interface TimelineEvent {
      id: string;
      timestamp: string;
      category: 'FIR' | 'CDR Call' | 'Transaction' | 'Sighting';
      title: string;
      detail: string;
      flagged: boolean;
    }
    const events: TimelineEvent[] = [];

    if (type === 'person') {
      const person = db.persons.find((p) => p.id === id);
      if (!person) {
        res.status(404).json({ error: 'Person not found' });
        return;
      }
      for (const c of db.cases.filter((cs) => cs.accusedIds.includes(id))) {
        events.push({
          id: c.id,
          timestamp: `${c.incidentDate}T12:00:00Z`,
          category: 'FIR',
          title: `${c.firNumber}: ${c.title}`,
          detail: `${c.locationName} · ${c.moSignature}`,
          flagged: c.severity === 'Critical',
        });
      }
      for (const cdr of db.cdrs.filter((r) => r.callerPersonId === id || r.receiverPersonId === id).slice(0, 35)) {
        events.push({
          id: cdr.id,
          timestamp: cdr.timestamp,
          category: 'CDR Call',
          title: `${cdr.callerPhone} → ${cdr.receiverPhone} (${cdr.durationSec}s)`,
          detail: `Tower ${cdr.cellTowerId} (${cdr.towerArea}) · IMEI ${cdr.imei}`,
          flagged: Boolean(cdr.anomalyTag),
        });
      }
      for (const txn of db.transactions.filter((t) => t.fromPersonId === id || t.toPersonId === id).slice(0, 35)) {
        events.push({
          id: txn.id,
          timestamp: txn.timestamp,
          category: 'Transaction',
          title: `₹${txn.amountINR.toLocaleString('en-IN')} (${txn.channel})`,
          detail: `${txn.fromAccount} → ${txn.toAccount} · ${txn.bankName}`,
          flagged: Boolean(txn.flagReason),
        });
      }
    } else {
      const caseObj = db.cases.find((c) => c.id === id);
      if (!caseObj) {
        res.status(404).json({ error: 'Case not found' });
        return;
      }
      events.push({
        id: caseObj.id,
        timestamp: `${caseObj.incidentDate}T10:00:00Z`,
        category: 'FIR',
        title: `Incident Occurred (${caseObj.firNumber})`,
        detail: caseObj.firSummary,
        flagged: true,
      });
      for (const accId of caseObj.accusedIds) {
        for (const cdr of db.cdrs.filter((r) => r.callerPersonId === accId).slice(0, 12)) {
          events.push({
            id: cdr.id,
            timestamp: cdr.timestamp,
            category: 'CDR Call',
            title: `Suspect ${accId} call (${cdr.durationSec}s)`,
            detail: `${cdr.callerPhone} → ${cdr.receiverPhone} @ ${cdr.towerArea}`,
            flagged: Boolean(cdr.anomalyTag),
          });
        }
        for (const txn of db.transactions.filter((t) => t.fromPersonId === accId || t.toPersonId === accId).slice(0, 10)) {
          events.push({
            id: txn.id,
            timestamp: txn.timestamp,
            category: 'Transaction',
            title: `₹${txn.amountINR.toLocaleString('en-IN')} via ${txn.channel}`,
            detail: `${txn.fromAccount} → ${txn.toAccount}`,
            flagged: Boolean(txn.flagReason),
          });
        }
      }
    }

    events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    res.json({ events });
  });

  // Financial Analysis (Sankey + Mule Fan-In/Fan-Out)
  app.get('/api/financial/analytics', requireAuth, (_req: AuthedRequest, res) => {
    const channelTotals = new Map<string, { channel: string; volumeINR: number; count: number; flaggedCount: number }>();
    const fanIn = new Map<string, { account: string; personId: string; personName: string; senders: Set<string>; totalInINR: number }>();
    const fanOut = new Map<string, { account: string; personId: string; personName: string; receivers: Set<string>; totalOutINR: number }>();

    for (const t of db.transactions) {
      const ch = channelTotals.get(t.channel) || { channel: t.channel, volumeINR: 0, count: 0, flaggedCount: 0 };
      ch.volumeINR += t.amountINR;
      ch.count += 1;
      if (t.flagReason) ch.flaggedCount += 1;
      channelTotals.set(t.channel, ch);

      if (t.toPersonId) {
        const fi = fanIn.get(t.toAccount) || {
          account: t.toAccount,
          personId: t.toPersonId,
          personName: db.persons.find((p) => p.id === t.toPersonId)?.name || t.toPersonId,
          senders: new Set(),
          totalInINR: 0,
        };
        fi.senders.add(t.fromAccount);
        fi.totalInINR += t.amountINR;
        fanIn.set(t.toAccount, fi);
      }

      if (t.fromPersonId) {
        const fo = fanOut.get(t.fromAccount) || {
          account: t.fromAccount,
          personId: t.fromPersonId,
          personName: db.persons.find((p) => p.id === t.fromPersonId)?.name || t.fromPersonId,
          receivers: new Set(),
          totalOutINR: 0,
        };
        fo.receivers.add(t.toAccount);
        fo.totalOutINR += t.amountINR;
        fanOut.set(t.fromAccount, fo);
      }
    }

    // Build Sankey nodes & links for Recharts Sankey / SVG flow
    const sankeyNodes = [
      { name: 'Origin: Retail Victim UPI' },
      { name: 'Origin: Extortion Cash Deposits' },
      { name: 'Mule Hub: AC-MH-40000193' },
      { name: 'Layering: Shell RTGS Pool' },
      { name: 'Exit: Crypto VASP Off-Ramp' },
      { name: 'Exit: Hawala / Cross-Border' },
    ];
    const sankeyLinks = [
      { source: 0, target: 2, value: 4250000 },
      { source: 1, target: 3, value: 3100000 },
      { source: 2, target: 3, value: 2950000 },
      { source: 2, target: 4, value: 1300000 },
      { source: 3, target: 4, value: 2800000 },
      { source: 3, target: 5, value: 3250000 },
    ];

    res.json({
      totalTransactions: db.transactions.length,
      totalVolumeINR: db.transactions.reduce((s, t) => s + t.amountINR, 0),
      flaggedTransactions: db.transactions.filter((t) => Boolean(t.flagReason)).slice(0, 40),
      channelBreakdown: Array.from(channelTotals.values()),
      topFanInMules: Array.from(fanIn.values())
        .map((x) => ({ account: x.account, personId: x.personId, personName: x.personName, uniqueSenders: x.senders.size, totalInINR: x.totalInINR }))
        .sort((a, b) => b.uniqueSenders - a.uniqueSenders)
        .slice(0, 8),
      topFanOutDistributors: Array.from(fanOut.values())
        .map((x) => ({ account: x.account, personId: x.personId, personName: x.personName, uniqueReceivers: x.receivers.size, totalOutINR: x.totalOutINR }))
        .sort((a, b) => b.uniqueReceivers - a.uniqueReceivers)
        .slice(0, 8),
      sankey: { nodes: sankeyNodes, links: sankeyLinks },
    });
  });

  // Communication (CDR) Analysis
  app.get('/api/cdr/analytics', requireAuth, (_req: AuthedRequest, res) => {
    const pairCounts = new Map<string, { caller: string; receiver: string; count: number; totalDur: number }>();
    const hourBins = Array.from({ length: 24 }, (_, h) => ({ hour: `${String(h).padStart(2, '0')}:00`, calls: 0, anomalies: 0 }));
    const towerOverlaps = new Map<string, { towerId: string; area: string; uniqueSuspects: Set<string>; calls: number }>();
    const imeiSwaps = db.cdrs.filter((c) => c.anomalyTag === 'IMEI/SIM Swap').slice(0, 25);

    for (const c of db.cdrs) {
      const hr = Number(c.timestamp.slice(11, 13)) || 0;
      hourBins[hr].calls += 1;
      if (c.anomalyTag) hourBins[hr].anomalies += 1;

      if (c.callerPersonId && c.receiverPersonId) {
        const key = `${c.callerPersonId}->${c.receiverPersonId}`;
        const p = pairCounts.get(key) || { caller: c.callerPersonId, receiver: c.receiverPersonId, count: 0, totalDur: 0 };
        p.count += 1;
        p.totalDur += c.durationSec;
        pairCounts.set(key, p);
      }

      const tw = towerOverlaps.get(c.cellTowerId) || { towerId: c.cellTowerId, area: c.towerArea, uniqueSuspects: new Set(), calls: 0 };
      if (c.callerPersonId) tw.uniqueSuspects.add(c.callerPersonId);
      tw.calls += 1;
      towerOverlaps.set(c.cellTowerId, tw);
    }

    const topPairs = Array.from(pairCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map((p) => ({
        ...p,
        callerName: db.persons.find((x) => x.id === p.caller)?.name || p.caller,
        receiverName: db.persons.find((x) => x.id === p.receiver)?.name || p.receiver,
      }));

    res.json({
      totalCdrs: db.cdrs.length,
      burstCount: db.cdrs.filter((c) => c.anomalyTag === 'Pre-Incident Burst').length,
      simSwapCount: db.cdrs.filter((c) => c.anomalyTag === 'IMEI/SIM Swap').length,
      nightSpikeCount: db.cdrs.filter((c) => c.anomalyTag === 'Late-Night Spike').length,
      hourlyDistribution: hourBins,
      topPairs,
      towerOverlaps: Array.from(towerOverlaps.values())
        .map((t) => ({ towerId: t.towerId, area: t.area, uniqueSuspects: t.uniqueSuspects.size, calls: t.calls }))
        .sort((a, b) => b.uniqueSuspects - a.uniqueSuspects)
        .slice(0, 10),
      imeiSwaps,
    });
  });

  // Officers & Recommendation Engine
  app.get('/api/officers', requireAuth, (_req: AuthedRequest, res) => {
    res.json({ total: db.officers.length, items: db.officers });
  });

  app.get('/api/officers/recommend/:caseId', requireAuth, (req: AuthedRequest, res) => {
    const caseObj = db.cases.find((c) => c.id === req.params.caseId);
    if (!caseObj) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }
    const result = recommendOfficersForCase(db.officers, caseObj);
    res.json({ caseObj, ...result });
  });

  // NLP Entity Extraction Studio
  app.post('/api/nlp/extract', requireAuth, (req: AuthedRequest, res) => {
    const { text } = req.body as { text?: string };
    if (!text?.trim()) {
      res.status(400).json({ error: 'FIR or intelligence text is required.' });
      return;
    }
    const entities = extractEntitiesFromText(text, db.persons);
    appendAudit(req.user!.email, req.user!.role, 'VIEW', 'NLPEngine', 'EXTRACT', `Extracted ${entities.length} entities from submitted text (${text.length} chars)`);
    res.json({ entities });
  });

  // Data Sources & Ingestion Center
  app.get('/api/sources', requireAuth, (_req: AuthedRequest, res) => {
    res.json({ sources: db.dataSources, duplicates: db.duplicates });
  });

  app.post('/api/sources/ingest', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Investigator', 'Analyst'])) {
      res.status(403).json({ error: 'Viewers cannot run ingestion pipelines.' });
      return;
    }
    const { sourceId, samplePayload, fileName } = req.body as { sourceId?: string; samplePayload?: string; fileName?: string };
    const src = db.dataSources.find((s) => s.id === sourceId) || db.dataSources[0];
    const lines = (samplePayload || '').split(/\r?\n/).filter((l) => l.trim().length > 0);
    const addedCount = Math.max(1, lines.length);
    src.recordCount += addedCount;
    src.lastSync = new Date().toISOString();
    src.status = 'Active';

    const extracted = extractEntitiesFromText(samplePayload || `${fileName || 'Batch upload'} by Vikram Deshmukh +91-9801-234567`, db.persons);
    appendAudit(req.user!.email, req.user!.role, 'INGEST', 'DataSource', src.id, `Ingested ${addedCount} records into ${src.name} (${extracted.length} entities resolved)`);
    res.json({
      source: src,
      validation: {
        rowsProcessed: addedCount,
        normalizedPhones: extracted.filter((e) => e.label === 'PHONE').length,
        entitiesExtracted: extracted.length,
        duplicateMatchesFound: extracted.filter((e) => Boolean(e.matchedPersonId)).length,
      },
      extractedPreview: extracted,
    });
  });

  app.post('/api/duplicates/:id/resolve', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer', 'Analyst'])) {
      res.status(403).json({ error: 'Insufficient role privileges to resolve entity duplicates.' });
      return;
    }
    const dup = db.duplicates.find((d) => d.id === req.params.id);
    if (!dup) {
      res.status(404).json({ error: 'Duplicate candidate not found' });
      return;
    }
    const { decision } = req.body as { decision: 'Merged' | 'Split / Distinct' };
    dup.status = decision;
    appendAudit(req.user!.email, req.user!.role, 'UPDATE', 'EntityResolution', dup.id, `Marked duplicate candidate ${dup.candidateName} as ${decision}`);
    res.json(dup);
  });

  // Global Search
  app.get('/api/search', requireAuth, (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const typeFilter = String(req.query.type || 'all');
    if (!q) {
      res.json({ persons: [], cases: [], victims: [], officers: [], alerts: [] });
      return;
    }
    const persons =
      typeFilter === 'all' || typeFilter === 'person'
        ? db.persons
            .filter(
              (p) =>
                p.name.toLowerCase().includes(q) ||
                p.id.toLowerCase().includes(q) ||
                p.aliases.some((a) => a.toLowerCase().includes(q)) ||
                p.phones.some((ph) => ph.includes(q)) ||
                p.vehicles.some((v) => v.toLowerCase().includes(q)) ||
                p.bankAccounts.some((a) => a.toLowerCase().includes(q)) ||
                p.gangOrganization.toLowerCase().includes(q)
            )
            .slice(0, 20)
        : [];
    const cases =
      typeFilter === 'all' || typeFilter === 'case'
        ? db.cases
            .filter(
              (c) =>
                c.firNumber.toLowerCase().includes(q) ||
                c.title.toLowerCase().includes(q) ||
                c.district.toLowerCase().includes(q) ||
                c.moSignature.toLowerCase().includes(q)
            )
            .slice(0, 15)
        : [];
    const victims =
      typeFilter === 'all' || typeFilter === 'victim'
        ? db.victims
            .filter((v) => v.displayCode.toLowerCase().includes(q) || v.firNumber.toLowerCase().includes(q) || v.crimeType.toLowerCase().includes(q))
            .slice(0, 15)
            .map((v) => maskVictim(v, req.user!.role))
        : [];
    const officers =
      typeFilter === 'all' || typeFilter === 'officer'
        ? db.officers
            .filter((o) => o.name.toLowerCase().includes(q) || o.badgeNo.toLowerCase().includes(q) || o.specializations.some((s) => s.includes(q)))
            .slice(0, 15)
        : [];
    const matchedAlerts =
      typeFilter === 'all' || typeFilter === 'alert'
        ? alerts.filter((a) => a.title.toLowerCase().includes(q) || a.explanation.toLowerCase().includes(q))
        : [];

    res.json({ persons, cases, victims, officers, alerts: matchedAlerts });
  });

  // Reports & Schedules
  app.get('/api/reports/schedules', requireAuth, (_req: AuthedRequest, res) => {
    res.json({ items: scheduledReports });
  });

  app.post('/api/reports/schedules', requireAuth, (req: AuthedRequest, res) => {
    const { title, cadence, scope, recipientUnit } = req.body as { title?: string; cadence?: string; scope?: string; recipientUnit?: string };
    if (!title) {
      res.status(400).json({ error: 'Report title is required' });
      return;
    }
    const item = {
      id: `REP-${String(scheduledReports.length + 1).padStart(2, '0')}`,
      title,
      cadence: cadence || 'Weekly',
      scope: scope || 'Selected Case',
      recipientUnit: recipientUnit || req.user!.unit,
      lastGenerated: new Date().toISOString(),
      format: 'PDF',
    };
    scheduledReports.unshift(item);
    appendAudit(req.user!.email, req.user!.role, 'EXPORT', 'ReportSchedule', item.id, `Scheduled automated intelligence report: ${title}`);
    res.status(201).json(item);
  });

  app.post('/api/reports/audit-export', requireAuth, (req: AuthedRequest, res) => {
    const { reportType, targetId } = req.body as { reportType?: string; targetId?: string };
    appendAudit(req.user!.email, req.user!.role, 'EXPORT', reportType || 'IntelligenceReport', targetId || 'GLOBAL', `Generated PDF/PNG intelligence export`);
    res.json({ ok: true });
  });

  // Admin: Users, Settings, Audit Logs
  app.get('/api/admin/overview', requireAuth, (req: AuthedRequest, res) => {
    if (!hasRole(req.user!, ['Admin', 'Senior Officer'])) {
      res.status(403).json({ error: 'Admin or Senior Officer clearance required.' });
      return;
    }
    res.json({
      users: users.map(({ passwordHash: _ph, ...safe }) => safe),
      settings: modelSettings,
      sources: db.dataSources,
      auditLogs: auditLogs.slice(0, 120),
      systemHealth: {
        apiStatus: 'Healthy',
        graphNodes: graph.nodes.length,
        graphEdges: graph.edges.length,
        recordsTotal: db.persons.length + db.cases.length + db.cdrs.length + db.transactions.length + db.victims.length,
      },
    });
  });

  app.post('/api/admin/users', requireAuth, (req: AuthedRequest, res) => {
    if (req.user!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Admins can provision user accounts.' });
      return;
    }
    const { email, name, role, unit, rank, password } = req.body as {
      email?: string;
      name?: string;
      role?: UserRole;
      unit?: string;
      rank?: string;
      password?: string;
    };
    if (!email || !name || !role || !password || password.length < 8) {
      res.status(400).json({ error: 'Email, name, role, and 8+ character password are required.' });
      return;
    }
    const newUser: StoredUser = {
      id: `USR-${String(users.length + 1).padStart(2, '0')}`,
      email: email.trim().toLowerCase(),
      name: name.trim(),
      badgeNo: `NG-${1110 + users.length}`,
      role,
      unit: unit || 'Special Task Force',
      rank: rank || role,
      passwordHash: hashPassword(password),
      active: true,
    };
    users.push(newUser);
    appendAudit(req.user!.email, req.user!.role, 'CREATE', 'UserAccount', newUser.id, `Provisioned ${role} account for ${newUser.email}`);
    const { passwordHash: _ph, ...safe } = newUser;
    res.status(201).json(safe);
  });

  app.put('/api/admin/settings', requireAuth, (req: AuthedRequest, res) => {
    if (req.user!.role !== 'Admin') {
      res.status(403).json({ error: 'Only Admins can modify model thresholds and compliance settings.' });
      return;
    }
    Object.assign(modelSettings, req.body);
    appendAudit(req.user!.email, req.user!.role, 'UPDATE', 'ModelSettings', 'GLOBAL', `Updated anomaly/compliance thresholds`);
    res.json(modelSettings);
  });

  app.get('/api/audit-logs', requireAuth, (req: AuthedRequest, res) => {
    const limit = Math.min(200, Number(req.query.limit || 80));
    res.json({ items: auditLogs.slice(0, limit) });
  });

  // OpenAPI 3.0 Spec endpoint
  app.get('/api/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: { title: 'NetraGraph AI Criminal Network Analysis API', version: '1.0.0' },
      paths: {
        '/api/auth/login': { post: { summary: 'Authenticate officer and issue 2FA challenge' } },
        '/api/auth/verify-2fa': { post: { summary: 'Verify 2FA OTP and issue JWT Bearer token' } },
        '/api/dashboard': { get: { summary: 'Dashboard KPIs, crime trends, hotspots, top-risk persons' } },
        '/api/persons': { get: { summary: 'List/filter 500 synthetic criminal records' }, post: { summary: 'Create person record' } },
        '/api/victims': { get: { summary: 'List victim records with RBAC field masking' } },
        '/api/cases': { get: { summary: 'List/filter 50 FIR cases' } },
        '/api/graph': { get: { summary: 'Retrieve filtered Cytoscape graph nodes and edges' } },
        '/api/influencers': { get: { summary: 'Ranked centrality & composite influencer metrics' } },
        '/api/influencers/disrupt': { post: { summary: 'Simulate node removal and network fragmentation' } },
        '/api/alerts': { get: { summary: 'Suspicious pattern & ML outlier alerts' } },
        '/api/officers/recommend/{caseId}': { get: { summary: 'Score 40 officers and recommend top 5 + team' } },
        '/api/nlp/extract': { post: { summary: 'Extract entities with confidence and duplicate resolution' } },
      },
    });
  });

  // Vite dev middleware or static dist
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NetraGraph Command Center running on http://localhost:${PORT}`);
  });
}

startServer();
