import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ActionButton, PageHeader, Panel, SelectInput, TextInput } from '../components/ui/Primitives';
import type { AuditLogEntry, AuthUser, DataSourceRecord, UserRole } from '../types/domain';
import { formatDateTime } from '../lib/utils';

// 19. Admin & Audit Page
export function AdminPage() {
  const { apiFetch, user } = useAuth();
  const [overview, setOverview] = useState<{
    users: (AuthUser & { active: boolean })[];
    settings: {
      isolationForestContamination: number;
      structuringThresholdINR: number;
      burstCallsWindowMinutes: number;
      burstCallsMinCount: number;
      fuzzyDuplicateThreshold: number;
      sessionTimeoutMinutes: number;
      dataRetentionDays: number;
      dpdpMaskingEnabled: boolean;
    };
    sources: DataSourceRecord[];
    auditLogs: AuditLogEntry[];
    systemHealth: { apiStatus: string; graphNodes: number; graphEdges: number; recordsTotal: number };
  } | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  // New user form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Investigator');
  const [newPassword, setNewPassword] = useState('');

  const load = async () => {
    setError('');
    try {
      const res = await apiFetch<typeof overview>('/api/admin/overview');
      setOverview(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Access denied');
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ name: newName, email: newEmail, role: newRole, password: newPassword }),
      });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setMsg('New officer account provisioned and logged.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to create user');
    }
  };

  const handleSaveSettings = async () => {
    if (!overview) return;
    setMsg('');
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(overview.settings),
      });
      setMsg('Model & compliance thresholds updated and audited.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  if (error) {
    return (
      <div className="space-y-4">
        <PageHeader title="Administration & Immutable Audit" />
        <Panel className="p-6 text-sm text-amber-300">
          {error} Switch to an Admin or Senior Officer session to inspect system governance controls.
        </Panel>
      </div>
    );
  }

  if (!overview) return <div className="p-6 text-sm text-slate-400">Loading administration overview...</div>;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administration, Model Thresholds & Immutable Audit"
        subtitle="Manage officer accounts, RBAC permissions, anomaly model thresholds, retention policies, and SHA-256 chained audit logs."
      />

      {msg && (
        <div className="p-3 rounded bg-emerald-950/50 border border-emerald-800/70 text-xs text-emerald-200">{msg}</div>
      )}

      {/* System Health */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Backend Service</div>
          <div className="mt-1 text-lg font-semibold text-emerald-400">{overview.systemHealth.apiStatus}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Graph Entities</div>
          <div className="mt-1 text-lg font-mono font-semibold text-slate-100 tabular-nums">{overview.systemHealth.graphNodes}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Graph Relationships</div>
          <div className="mt-1 text-lg font-mono font-semibold text-slate-100 tabular-nums">{overview.systemHealth.graphEdges}</div>
        </Panel>
        <Panel className="p-4">
          <div className="text-xs text-slate-400">Total Indexed Rows</div>
          <div className="mt-1 text-lg font-mono font-semibold text-slate-100 tabular-nums">{overview.systemHealth.recordsTotal.toLocaleString()}</div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Users + Provisioning */}
        <Panel className="lg:col-span-7 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">User Accounts & Role Matrix</h2>
          <div className="divide-y divide-slate-800 text-xs">
            {overview.users.map((u) => (
              <div key={u.id} className="py-2 flex items-center justify-between">
                <div>
                  <div className="font-medium text-slate-100">{u.name} · {u.badgeNo}</div>
                  <div className="text-slate-400">{u.email} · {u.unit}</div>
                </div>
                <span className="font-mono text-blue-400">{u.role}</span>
              </div>
            ))}
          </div>

          {user?.role === 'Admin' && (
            <form onSubmit={handleCreateUser} className="pt-4 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <TextInput value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Officer Full Name" required />
              <TextInput type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Official Email" required />
              <SelectInput value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)}>
                <option value="Senior Officer">Senior Officer</option>
                <option value="Investigator">Investigator</option>
                <option value="Analyst">Analyst</option>
                <option value="Viewer">Viewer</option>
                <option value="Admin">Admin</option>
              </SelectInput>
              <TextInput type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Initial Passcode (8+ chars)" required />
              <div className="sm:col-span-2">
                <ActionButton type="submit" size="sm" variant="primary">Provision Officer Account</ActionButton>
              </div>
            </form>
          )}
        </Panel>

        {/* Model & Compliance Thresholds */}
        <Panel className="lg:col-span-5 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Model & DPDP Compliance Thresholds</h2>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Structuring Alert Threshold (INR)</label>
              <TextInput
                type="number"
                value={overview.settings.structuringThresholdINR}
                onChange={(e) =>
                  setOverview({ ...overview, settings: { ...overview.settings, structuringThresholdINR: Number(e.target.value) } })
                }
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Isolation Forest Contamination</label>
              <TextInput
                type="number"
                step="0.01"
                value={overview.settings.isolationForestContamination}
                onChange={(e) =>
                  setOverview({ ...overview, settings: { ...overview.settings, isolationForestContamination: Number(e.target.value) } })
                }
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Fuzzy Duplicate Merge Threshold</label>
              <TextInput
                type="number"
                step="0.01"
                value={overview.settings.fuzzyDuplicateThreshold}
                onChange={(e) =>
                  setOverview({ ...overview, settings: { ...overview.settings, fuzzyDuplicateThreshold: Number(e.target.value) } })
                }
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Data Retention Window (Days)</label>
              <TextInput
                type="number"
                value={overview.settings.dataRetentionDays}
                onChange={(e) =>
                  setOverview({ ...overview, settings: { ...overview.settings, dataRetentionDays: Number(e.target.value) } })
                }
              />
            </div>
            {user?.role === 'Admin' && (
              <ActionButton size="sm" variant="primary" onClick={handleSaveSettings}>
                Save Thresholds
              </ActionButton>
            )}
          </div>
        </Panel>
      </div>

      {/* Immutable Audit Log */}
      <Panel className="overflow-hidden">
        <div className="p-4 border-b border-slate-800 text-sm font-semibold text-slate-100">
          Immutable SHA-256 Chained Audit Ledger
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0D1526] border-b border-slate-800 text-slate-400">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor & Role</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Resource</th>
                <th className="px-4 py-2.5">Detail</th>
                <th className="px-4 py-2.5">Chain Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {overview.auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2 font-mono text-slate-400 whitespace-nowrap">{formatDateTime(log.timestamp)}</td>
                  <td className="px-4 py-2 text-slate-200 whitespace-nowrap">{log.actorEmail} ({log.actorRole})</td>
                  <td className="px-4 py-2 font-mono text-blue-400">{log.action}</td>
                  <td className="px-4 py-2 text-slate-300">{log.resourceType} · {log.resourceId}</td>
                  <td className="px-4 py-2 text-slate-400">{log.detail}</td>
                  <td className="px-4 py-2 font-mono text-emerald-400">{log.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

// 20a. Profile & Settings
export function ProfileSettingsPage() {
  const { user, logout } = useAuth();
  const [timeoutMin, setTimeoutMin] = useState('60');

  return (
    <div className="space-y-6">
      <PageHeader title="Officer Profile & Workspace Settings" subtitle="Session security, role permissions, and local workspace preferences." />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Panel className="p-5 space-y-3 text-sm">
          <h2 className="font-semibold text-slate-100">Active Officer Credentials</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-slate-400">Name:</span><span>{user?.name}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Badge Number:</span><span className="font-mono">{user?.badgeNo}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Assigned Role:</span><span className="text-blue-400 font-medium">{user?.role}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Unit:</span><span>{user?.unit}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Email:</span><span className="font-mono">{user?.email}</span></div>
          </div>
          <div className="pt-3 border-t border-slate-800">
            <ActionButton size="sm" variant="danger" onClick={logout}>Terminate Active Session</ActionButton>
          </div>
        </Panel>

        <Panel className="p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-slate-100">Security Preferences</h2>
          <div>
            <label className="block text-slate-400 mb-1">Idle Auto-Lock Timeout (Minutes)</label>
            <SelectInput value={timeoutMin} onChange={(e) => setTimeoutMin(e.target.value)} className="w-full">
              <option value="15">15 Minutes (High Security)</option>
              <option value="30">30 Minutes</option>
              <option value="60">60 Minutes (Standard)</option>
            </SelectInput>
          </div>
          <p className="text-slate-400">
            JWT bearer credentials are held strictly in volatile memory and automatically purge upon tab closure or timeout.
          </p>
        </Panel>
      </div>
    </div>
  );
}

// 20b. Privacy & Ethics Compliance Notice
export function PrivacyEthicsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Privacy, Ethics & DPDP Act 2023 Compliance"
        subtitle="Lawful basis, human-in-the-loop governance, field-level masking, and algorithmic fairness safeguards."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
        <Panel className="p-5 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-slate-100">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Human-in-the-Loop & Evidentiary Standard
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Risk scores (0–100), centrality metrics, MO similarity percentages, suspicious pattern alerts, and officer recommendations generated by NetraGraph are strictly investigative leads and decision-support indicators—never standalone proof of guilt or probable cause. All actions require human analyst and supervising officer verification.
          </p>
        </Panel>

        <Panel className="p-5 space-y-3">
          <div className="font-semibold text-slate-100">Data Protection (India DPDP Act, 2023)</div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Every ingested dataset records its legal authorization reference (e.g. Sec. 95 telecom notice, Magistrate warrant, or PMLA subpoena), source reliability grade (A–D), and retention expiry window. Victim PII is masked by default for Viewer and Analyst roles and requires audited unmasking by authorized Investigators or Senior Officers.
          </p>
        </Panel>

        <Panel className="p-5 space-y-3 md:col-span-2">
          <div className="font-semibold text-slate-100">Encryption, Auditability & Non-Discrimination</div>
          <p className="text-xs text-slate-300 leading-relaxed">
            In production deployment, PostgreSQL, Neo4j, and object stores use TLS 1.3 in transit and AES-256 at rest, with scrypt password hashing and HS256/RS256 short-lived JWTs. Every record access, edit, unmask, assignment, and export is chained via SHA-256 into an immutable audit log. Officer recommendation excludes personal attributes (religion, caste, gender) entirely.
          </p>
        </Panel>
      </div>
    </div>
  );
}

// 20c. Help & Documentation
export function HelpDocsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Investigator Documentation & API Reference"
        subtitle="Operational workflow guide, intelligence grading rubric, and OpenAPI 3.0 backend endpoints."
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <Panel className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100">Source Reliability Grading Rubric (A–D)</h2>
          <div className="space-y-2 text-slate-300">
            <div><strong className="font-mono text-emerald-400">Grade A:</strong> Verified primary official records (CCTNS FIRs, certified Telecom CDRs, FIU bank ledgers).</div>
            <div><strong className="font-mono text-blue-400">Grade B:</strong> Corroborated surveillance field notes and ANPR toll logs.</div>
            <div><strong className="font-mono text-amber-400">Grade C:</strong> Open-source social media intelligence requiring secondary verification.</div>
            <div><strong className="font-mono text-red-400">Grade D:</strong> Uncorroborated informant tips; isolated in graph until corroborated.</div>
          </div>
        </Panel>

        <Panel className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-400" />
            Core API Endpoints (/api/openapi.json)
          </h2>
          <div className="font-mono space-y-1.5 text-slate-300">
            <div>POST /api/auth/login & /api/auth/verify-2fa</div>
            <div>GET  /api/persons, /api/victims, /api/cases</div>
            <div>GET  /api/graph, /api/graph/shortest-path</div>
            <div>GET  /api/influencers & POST /api/influencers/disrupt</div>
            <div>GET  /api/alerts & POST /api/alerts/:id/feedback</div>
            <div>GET  /api/officers/recommend/:caseId</div>
            <div>POST /api/nlp/extract & POST /api/sources/ingest</div>
          </div>
          <a href="/api/openapi.json" target="_blank" rel="noreferrer" className="inline-block text-blue-400 hover:underline pt-1">
            Inspect Live OpenAPI 3.0 JSON
          </a>
        </Panel>
      </div>
    </div>
  );
}

// 20d. 404 Page
export function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center space-y-4">
      <div className="text-3xl font-mono font-semibold text-slate-400">404</div>
      <h1 className="text-xl font-semibold text-slate-100">Intelligence View Not Found</h1>
      <p className="text-sm text-slate-400 max-w-md">
        The requested route does not exist in NetraGraph. Return to the command dashboard to continue analysis.
      </p>
      <Link to="/" className="px-4 py-2 text-sm font-medium rounded-md bg-blue-600 hover:bg-blue-500 text-white">
        Return to Dashboard
      </Link>
    </div>
  );
}
